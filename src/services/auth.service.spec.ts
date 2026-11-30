import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import { UserRole } from '../common/enums/domain.enums';
import type { RefreshTokensRepository } from '../repositories/refresh-tokens.repository';
import type { UsersRepository } from '../repositories/users.repository';
import { AuthService } from './auth.service';
import { SharedDataService } from './shared-data.service';

interface MockRefreshRow {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revoked: boolean;
}

describe('AuthService Hybrid Token Rotation & Reuse Detection', () => {
  const jwtService = new JwtService({ secret: 'unit-test-secret' });
  const sharedDataService = new SharedDataService();
  const baseUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'victor@cookshare.test',
    name: 'Victor Chef',
    role: UserRole.USER,
    passwordHash: 'unused',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  function createService(initialTokens: MockRefreshRow[] = []) {
    const tokens: MockRefreshRow[] = [...initialTokens];

    const usersRepository = {
      findByEmail: jest.fn().mockResolvedValue(baseUser),
      findById: jest.fn().mockResolvedValue(baseUser),
      create: jest.fn().mockResolvedValue(baseUser),
    } as unknown as UsersRepository;

    const revokeAllForUser = jest.fn((userId: string) => {
      let count = 0;
      for (const row of tokens) {
        if (row.userId === userId && !row.revoked) {
          row.revoked = true;
          count += 1;
        }
      }
      return Promise.resolve(count);
    });

    const withTransaction = jest.fn((cb: (tx: unknown) => Promise<number>) =>
      cb(undefined),
    );

    const refreshTokensRepository = {
      findByTokenHash: jest.fn((tokenHash: string) =>
        Promise.resolve(tokens.find((t) => t.tokenHash === tokenHash) ?? null),
      ),
      create: jest.fn((data: Omit<MockRefreshRow, 'id'>) => {
        const created: MockRefreshRow = {
          id: `rt-${tokens.length + 1}`,
          ...data,
        };
        tokens.push(created);
        return Promise.resolve(created);
      }),
      markRevokedIfActive: jest.fn((id: string) => {
        const row = tokens.find((t) => t.id === id && !t.revoked);
        if (!row) return Promise.resolve(0);
        row.revoked = true;
        return Promise.resolve(1);
      }),
      revokeByTokenHash: jest.fn((tokenHash: string) => {
        const row = tokens.find((t) => t.tokenHash === tokenHash && !t.revoked);
        if (!row) return Promise.resolve(0);
        row.revoked = true;
        return Promise.resolve(1);
      }),
      revokeAllForUser,
      withTransaction,
    } as unknown as RefreshTokensRepository;

    const service = new AuthService(
      usersRepository,
      refreshTokensRepository,
      jwtService,
      sharedDataService,
      {
        secret: 'unit-test-secret',
        expiresIn: '15m',
        refreshExpiresDays: 7,
        cookieSecure: false,
      },
    );

    return {
      service,
      tokens,
      usersRepository,
      revokeAllForUser,
      withTransaction,
    };
  }

  function sha256(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  it('rotates active refresh tokens inside a transaction and hashes the stored secret', async () => {
    const raw1 = 'raw-refresh-token-1';
    const { service, tokens, withTransaction } = createService([
      {
        id: 'rt-1',
        tokenHash: sha256(raw1),
        userId: baseUser.id,
        expiresAt: new Date(Date.now() + 60_000),
        revoked: false,
      },
    ]);

    const result = await service.refresh(raw1);

    expect(result.accessToken).toBeDefined();
    expect(result.refreshToken).toBeDefined();
    expect(result.refreshToken).not.toBe(raw1);
    expect(tokens[0]?.revoked).toBe(true);
    expect(tokens).toHaveLength(2);
    expect(tokens[1]?.tokenHash).toBe(sha256(result.refreshToken));
    expect(tokens[1]?.revoked).toBe(false);
    expect(withTransaction).toHaveBeenCalledTimes(1);
  });

  it('detects revoked token reuse, revokes all active tokens for userId, and throws 401', async () => {
    const reusedRaw = 'already-rotated-token';
    const activeRaw = 'current-active-token';
    const { service, tokens, revokeAllForUser } = createService([
      {
        id: 'rt-old',
        tokenHash: sha256(reusedRaw),
        userId: baseUser.id,
        expiresAt: new Date(Date.now() + 60_000),
        revoked: true,
      },
      {
        id: 'rt-active',
        tokenHash: sha256(activeRaw),
        userId: baseUser.id,
        expiresAt: new Date(Date.now() + 60_000),
        revoked: false,
      },
    ]);

    await expect(service.refresh(reusedRaw)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(revokeAllForUser).toHaveBeenCalledWith(baseUser.id);
    expect(tokens.every((t) => t.revoked)).toBe(true);
  });

  it('revokes all user tokens and throws 401 when refresh token is expired', async () => {
    const expiredRaw = 'expired-refresh-token';
    const { service, tokens, revokeAllForUser } = createService([
      {
        id: 'rt-exp',
        tokenHash: sha256(expiredRaw),
        userId: baseUser.id,
        expiresAt: new Date(Date.now() - 5_000),
        revoked: false,
      },
    ]);

    await expect(service.refresh(expiredRaw)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(revokeAllForUser).toHaveBeenCalledWith(baseUser.id);
    expect(tokens[0]?.revoked).toBe(true);
  });

  it('revokes token hash on logout', async () => {
    const raw = 'logout-token';
    const { service, tokens } = createService([
      {
        id: 'rt-logout',
        tokenHash: sha256(raw),
        userId: baseUser.id,
        expiresAt: new Date(Date.now() + 60_000),
        revoked: false,
      },
    ]);

    await expect(service.logout(raw)).resolves.toEqual({ loggedOut: true });
    expect(tokens[0]?.revoked).toBe(true);
  });

  it('returns stateless session claims from getMe without querying PostgreSQL', () => {
    const findById = jest.fn();
    const { service, usersRepository } = createService();
    (usersRepository as unknown as { findById: typeof findById }).findById =
      findById;

    const claims = {
      id: baseUser.id,
      email: baseUser.email,
      name: baseUser.name,
      role: baseUser.role,
    };

    expect(service.getMe(claims)).toEqual(claims);
    expect(findById).not.toHaveBeenCalled();
  });
});
