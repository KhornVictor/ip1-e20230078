import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { LoginDto, RegisterDto } from '../../../common/dto/auth.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { AuthService, type AuthResponse } from '../../../services/auth.service';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from '../auth.routes';

function extractRefreshToken(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const parsedCookie = cookies?.[REFRESH_COOKIE_NAME];
  if (typeof parsedCookie === 'string' && parsedCookie.length > 0) {
    return parsedCookie;
  }

  const rawCookieHeader = req.headers.cookie;
  if (!rawCookieHeader) {
    return undefined;
  }

  for (const part of rawCookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) {
      continue;
    }
    const key = part.slice(0, idx).trim();
    if (key === REFRESH_COOKIE_NAME) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }

  return undefined;
}

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Public()
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const session = await this.authService.register(dto);
    this.setRefreshCookie(res, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const session = await this.authService.login(dto);
    this.setRefreshCookie(res, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const session = await this.authService.refresh(extractRefreshToken(req));
    this.setRefreshCookie(res, session.refreshToken);
    return { accessToken: session.accessToken, user: session.user };
  }

  @Post('logout')
  @Public()
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.logout(extractRefreshToken(req));
    res.clearCookie(REFRESH_COOKIE_NAME, this.getRefreshCookieOptions(false));
    return result;
  }

  @Get('me')
  @Roles(UserRole.USER, UserRole.MEMBER, UserRole.ADMIN)
  getMe(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return this.authService.getMe(user);
  }

  private getRefreshCookieOptions(includeMaxAge: boolean): CookieOptions {
    return {
      httpOnly: true,
      secure: this.authService.isCookieSecure(),
      sameSite: 'strict',
      path: REFRESH_COOKIE_PATH,
      ...(includeMaxAge
        ? { maxAge: this.authService.getRefreshCookieMaxAgeMs() }
        : {}),
    };
  }

  private setRefreshCookie(res: Response, rawRefreshToken: string): void {
    res.cookie(
      REFRESH_COOKIE_NAME,
      rawRefreshToken,
      this.getRefreshCookieOptions(true),
    );
  }
}
