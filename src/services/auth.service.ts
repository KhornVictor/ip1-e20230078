import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import type { LoginDto, RegisterDto } from '../common/dto/auth.dto';
import { UserRole } from '../common/enums/domain.enums';
import type {
  AuthenticatedUser,
  JwtUserPayload,
} from '../common/interfaces/auth-request.interface';
import jwtConfig, { type JwtConfig } from '../config/jwt.config';
import { RefreshTokensRepository } from '../repositories/refresh-tokens.repository';
import { UsersRepository } from '../repositories/users.repository';
import { SharedDataService, type SanitizedUser } from './shared-data.service';

type JwtExpiresIn = `${number}${'d' | 'h' | 'm' | 's'}` | number;

export interface AuthResponse {
  accessToken: string;
  user: SanitizedUser;
}

export interface IssuedAuthSession extends AuthResponse {
  refreshToken: string;
}

interface AuthUserRecord {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarFileId?: string | null;
  avatarUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class AuthService {
  private readonly saltRounds = 10;

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly refreshTokensRepository: RefreshTokensRepository,
    private readonly jwtService: JwtService,
    private readonly sharedDataService: SharedDataService,
    @Inject(jwtConfig.KEY) private readonly jwtSettings: JwtConfig,
  ) {}

  getRefreshCookieMaxAgeMs(): number {
    return this.jwtSettings.refreshExpiresDays * 24 * 60 * 60 * 1000; //  days to milliseconds
  }

  isCookieSecure(): boolean {
    return this.jwtSettings.cookieSecure;
  }

  async register(dto: RegisterDto): Promise<IssuedAuthSession> {
    const cleanedEmail = this.sharedDataService.cleanEmail(dto.email);
    const cleanedName = this.sharedDataService.cleanText(dto.name);

    const existing = await this.usersRepository.findByEmail(cleanedEmail);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.saltRounds);
    const createdUser = await this.usersRepository.create({
      name: cleanedName,
      email: cleanedEmail,
      passwordHash,
      role: UserRole.USER,
    });

    return this.issueAuthSession(createdUser);
  }

  async login(dto: LoginDto): Promise<IssuedAuthSession> {
    const cleanedEmail = this.sharedDataService.cleanEmail(dto.email);
    const user = await this.usersRepository.findByEmail(cleanedEmail);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.issueAuthSession(user);
  }

  async refresh(rawRefreshToken?: string): Promise<IssuedAuthSession> {
    const cleanedToken = rawRefreshToken?.trim();
    if (!cleanedToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }

    const incomingHash = this.hashToken(cleanedToken);
    const storedToken =
      await this.refreshTokensRepository.findByTokenHash(incomingHash);
    if (!storedToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Revoke every active session outside the throwing transaction if reuse or expiry is detected.
    if (
      storedToken.revoked ||
      new Date(storedToken.expiresAt).getTime() <= Date.now()
    ) {
      await this.refreshTokensRepository.revokeAllForUser(storedToken.userId);
      throw new UnauthorizedException(
        'Refresh token expired or reuse detected',
      );
    }

    const user = await this.usersRepository.findById(storedToken.userId);
    if (!user) {
      await this.refreshTokensRepository.revokeAllForUser(storedToken.userId);
      throw new UnauthorizedException('Authenticated user no longer exists');
    }

    const nextRawToken = this.generateRefreshToken();
    const nextTokenHash = this.hashToken(nextRawToken);
    const nextExpiresAt = this.computeRefreshExpiry();

    const rotatedCount = await this.refreshTokensRepository.withTransaction(
      async (transaction) => {
        const affected = await this.refreshTokensRepository.markRevokedIfActive(
          storedToken.id,
          transaction,
        );
        if (affected === 0) {
          return 0;
        }

        await this.refreshTokensRepository.create(
          {
            tokenHash: nextTokenHash,
            userId: user.id,
            expiresAt: nextExpiresAt,
            revoked: false,
          },
          transaction,
        );
        return affected;
      },
    );

    if (rotatedCount === 0) {
      await this.refreshTokensRepository.revokeAllForUser(user.id);
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    return {
      accessToken: await this.signAccessToken(user),
      refreshToken: nextRawToken,
      user: this.sharedDataService.sanitizeUser(user),
    };
  }

  async logout(rawRefreshToken?: string): Promise<{ loggedOut: boolean }> {
    const cleanedToken = rawRefreshToken?.trim();
    if (cleanedToken) {
      await this.refreshTokensRepository.revokeByTokenHash(
        this.hashToken(cleanedToken),
      );
    }

    return { loggedOut: true };
  }

  getMe(user: AuthenticatedUser): AuthenticatedUser {
    if (!user?.id) {
      throw new UnauthorizedException('Invalid authentication token payload');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
  }

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private generateRefreshToken(): string {
    return crypto.randomBytes(48).toString('hex');
  }

  private computeRefreshExpiry(): Date {
    return new Date(Date.now() + this.getRefreshCookieMaxAgeMs());
  }

  private signAccessToken(user: AuthUserRecord): Promise<string> {
    const payload: JwtUserPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    return this.jwtService.signAsync(payload, {
      secret: this.jwtSettings.secret,
      expiresIn: this.jwtSettings.expiresIn as JwtExpiresIn,
    });
  }

  private async issueAuthSession(
    user: AuthUserRecord,
  ): Promise<IssuedAuthSession> {
    const rawRefreshToken = this.generateRefreshToken();
    await this.refreshTokensRepository.create({
      tokenHash: this.hashToken(rawRefreshToken),
      userId: user.id,
      expiresAt: this.computeRefreshExpiry(),
      revoked: false,
    });

    return {
      accessToken: await this.signAccessToken(user),
      refreshToken: rawRefreshToken,
      user: this.sharedDataService.sanitizeUser(user),
    };
  }
}
