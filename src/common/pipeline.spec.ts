import {
  BadRequestException,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { NextFunction, Response } from 'express';
import { lastValueFrom, of } from 'rxjs';
import { SharedDataService } from '../services/shared-data.service';
import { UserRole } from './enums/domain.enums';
import { GlobalExceptionFilter } from './filters/http-exception.filter';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { ResponseStructureInterceptor } from './interceptors/response-structure.interceptor';
import type { AuthenticatedRequest } from './interfaces/auth-request.interface';
import { AuthenticationMiddleware } from './middleware/authentication.middleware';
import { RouteAuthorizationMiddleware } from './middleware/route-authorization.middleware';
import { ParseUuidPipe } from './pipes/parse-uuid.pipe';
import { AppValidationPipe } from './pipes/validation.pipe';

describe('API Flowchart 4-Role Pipeline Units', () => {
  const sharedDataService = new SharedDataService();
  const jwtSecret = 'test-secret';
  const jwtService = new JwtService({ secret: jwtSecret });

  describe('Middleware (Authentication)', () => {
    const middleware = new AuthenticationMiddleware(jwtService, {
      secret: jwtSecret,
      expiresIn: '15m',
      refreshExpiresDays: 7,
      cookieSecure: false,
    });

    it('rejects /api/v1/user, /api/v1/member, and /api/v1/admin routes without Authorization header (401)', async () => {
      for (const url of [
        '/api/v1/user/favorites',
        '/api/v1/member/recipes',
        '/api/v1/admin/moderation',
      ]) {
        const req = {
          method: 'GET',
          originalUrl: url,
          headers: {},
        } as unknown as AuthenticatedRequest;
        const next: NextFunction = jest.fn();

        await expect(middleware.use(req, {} as Response, next)).rejects.toThrow(
          UnauthorizedException,
        );
        expect(next).not.toHaveBeenCalled();
      }
    });

    it('allows /api/v1/public and /api/v1/auth/{login,register,refresh,logout} routes without Authorization header', async () => {
      for (const url of [
        '/api/v1/public/recipes?page=1&limit=9',
        '/api/v1/auth/login',
        '/api/v1/auth/register',
        '/api/v1/auth/refresh',
        '/api/v1/auth/logout',
      ]) {
        const req = {
          method: url.includes('auth') ? 'POST' : 'GET',
          originalUrl: url,
          headers: {},
        } as unknown as AuthenticatedRequest;
        const next: NextFunction = jest.fn();

        await middleware.use(req, {} as Response, next);
        expect(next).toHaveBeenCalledTimes(1);
        expect(req.user).toBeUndefined();
      }
    });

    it('rejects /api/v1/auth/me without Authorization header (401)', async () => {
      const req = {
        method: 'GET',
        originalUrl: '/api/v1/auth/me',
        headers: {},
      } as unknown as AuthenticatedRequest;
      const next: NextFunction = jest.fn();

      await expect(middleware.use(req, {} as Response, next)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(next).not.toHaveBeenCalled();
    });

    it('attaches user payload when a valid Bearer token is provided', async () => {
      const token = await jwtService.signAsync({
        sub: '11111111-1111-4111-8111-111111111111',
        email: 'user@cookshare.test',
        name: 'Auth User',
        role: UserRole.USER,
      });

      const req = {
        method: 'GET',
        originalUrl: '/api/v1/user/me',
        headers: { authorization: `Bearer ${token}` },
      } as unknown as AuthenticatedRequest;
      const next: NextFunction = jest.fn();

      await middleware.use(req, {} as Response, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(req.user?.role).toBe(UserRole.USER);
    });

    it('rejects invalid Bearer tokens even on /api/v1/public routes (401)', async () => {
      const req = {
        method: 'GET',
        originalUrl: '/api/v1/public/recipes',
        headers: { authorization: 'Bearer invalid.jwt.token' },
      } as unknown as AuthenticatedRequest;
      const next: NextFunction = jest.fn();

      await expect(middleware.use(req, {} as Response, next)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('Routes (Middleware Authorization for 4 Roles)', () => {
    const routeAuth = new RouteAuthorizationMiddleware();

    it('blocks USER from /api/v1/member and /api/v1/admin routes with 403 Forbidden', () => {
      for (const url of [
        '/api/v1/member/recipes',
        '/api/v1/admin/moderation',
      ]) {
        const req = {
          method: 'GET',
          originalUrl: url,
          user: {
            id: '1',
            email: 'u@test.com',
            name: 'U',
            role: UserRole.USER,
          },
        } as unknown as AuthenticatedRequest;

        expect(() => routeAuth.use(req, {} as Response, jest.fn())).toThrow(
          ForbiddenException,
        );
      }
    });

    it('allows MEMBER on /api/v1/user and /api/v1/member routes, blocks from /api/v1/admin (403)', () => {
      const memberUser = {
        id: '2',
        email: 'm@test.com',
        name: 'M',
        role: UserRole.MEMBER,
      };

      const nextUser = jest.fn();
      routeAuth.use(
        {
          method: 'GET',
          originalUrl: '/api/v1/user/me',
          user: memberUser,
        } as unknown as AuthenticatedRequest,
        {} as Response,
        nextUser,
      );
      expect(nextUser).toHaveBeenCalledTimes(1);

      const nextMember = jest.fn();
      routeAuth.use(
        {
          method: 'POST',
          originalUrl: '/api/v1/member/recipes',
          user: memberUser,
        } as unknown as AuthenticatedRequest,
        {} as Response,
        nextMember,
      );
      expect(nextMember).toHaveBeenCalledTimes(1);

      expect(() =>
        routeAuth.use(
          {
            method: 'GET',
            originalUrl: '/api/v1/admin/moderation',
            user: memberUser,
          } as unknown as AuthenticatedRequest,
          {} as Response,
          jest.fn(),
        ),
      ).toThrow(ForbiddenException);
    });

    it('allows ADMIN access to /api/v1/admin/moderation', () => {
      const req = {
        method: 'GET',
        originalUrl: '/api/v1/admin/moderation',
        user: {
          id: '3',
          email: 'a@test.com',
          name: 'A',
          role: UserRole.ADMIN,
        },
      } as unknown as AuthenticatedRequest;
      const next = jest.fn();

      routeAuth.use(req, {} as Response, next);
      expect(next).toHaveBeenCalledTimes(1);
    });
  });

  describe('Guards & Controller Authorization Decorators', () => {
    it('JwtAuthGuard enforces authentication when not @Public', () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue(false),
      } as unknown as Reflector;
      const guard = new JwtAuthGuard(reflector);

      const ctx = {
        getHandler: jest.fn(),
        getClass: jest.fn(),
        switchToHttp: () => ({
          getRequest: () => ({}),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
    });

    it('RolesGuard enforces @Roles metadata (403 Forbidden)', () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue([UserRole.ADMIN]),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      const ctx = {
        getHandler: jest.fn(),
        getClass: jest.fn(),
        switchToHttp: () => ({
          getRequest: () => ({
            user: {
              id: 'u1',
              email: 'u@test.com',
              name: 'U',
              role: UserRole.MEMBER,
            },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });
  });

  describe('Pipes (Validate Data)', () => {
    it('ParseUuidPipe rejects malformed UUIDs with 400 Bad Request', () => {
      const pipe = new ParseUuidPipe();
      expect(() => pipe.transform('not-a-uuid')).toThrow(BadRequestException);
      expect(pipe.transform('11111111-1111-4111-8111-111111111111')).toBe(
        '11111111-1111-4111-8111-111111111111',
      );
    });

    it('AppValidationPipe instantiates cleanly', () => {
      const pipe = new AppValidationPipe();
      expect(pipe).toBeDefined();
    });
  });

  describe('Shared Service (Clean Data)', () => {
    it('sanitizes users by omitting passwordHash', () => {
      const sanitized = sharedDataService.sanitizeUser({
        id: 'u1',
        email: 'chef@test.com',
        name: 'Chef',
        role: UserRole.USER,
        passwordHash: 'secret-hash',
        createdAt: new Date(),
        updatedAt: new Date(),
      } as unknown as Parameters<SharedDataService['sanitizeUser']>[0]);

      expect('passwordHash' in sanitized).toBe(false);
      expect(sanitized.email).toBe('chef@test.com');
    });

    it('enforces ownership checks and blocks non-owner members', () => {
      expect(() =>
        sharedDataService.ensureOwnerOrAdmin('owner-1', {
          id: 'other-2',
          email: 'other@test.com',
          name: 'Other',
          role: UserRole.MEMBER,
        }),
      ).toThrow(ForbiddenException);

      expect(() =>
        sharedDataService.ensureOwnerOrAdmin('owner-1', {
          id: 'admin-3',
          email: 'admin@test.com',
          name: 'Admin',
          role: UserRole.ADMIN,
        }),
      ).not.toThrow();
    });
  });

  describe('Filter Exception Error & Interceptor (Response Structure)', () => {
    it('formats HttpException errors into unified Response Structure', () => {
      const filter = new GlobalExceptionFilter();
      const json = jest.fn();
      const status = jest.fn().mockReturnValue({ json });

      const host = {
        switchToHttp: () => ({
          getResponse: () => ({ status }),
          getRequest: () => ({
            method: 'POST',
            originalUrl: '/api/v1/public/auth/register',
          }),
        }),
      } as unknown as Parameters<GlobalExceptionFilter['catch']>[1];

      filter.catch(new ConflictException('Email exists'), host);

      expect(status).toHaveBeenCalledWith(409);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          statusCode: 409,
          message: 'Email exists',
          path: '/api/v1/public/auth/register',
        }),
      );
    });

    it('logs specific underlying exception details for 5XX errors while returning generic HTTP body', () => {
      const filter = new GlobalExceptionFilter();
      const loggerErrorSpy = jest
        .spyOn(
          (filter as unknown as { logger: { error: jest.Mock } }).logger,
          'error',
        )
        .mockImplementation(() => undefined);
      const json = jest.fn();
      const status = jest.fn().mockReturnValue({ json });

      const host = {
        switchToHttp: () => ({
          getResponse: () => ({ status }),
          getRequest: () => ({
            method: 'GET',
            originalUrl: '/api/v1/public/recipes',
          }),
        }),
      } as unknown as Parameters<GlobalExceptionFilter['catch']>[1];

      const rootErr = new Error('Unable to find a valid association');
      filter.catch(rootErr, host);

      expect(status).toHaveBeenCalledWith(500);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          statusCode: 500,
          message: 'Internal server error',
        }),
      );
      expect(loggerErrorSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          '[5XX] GET /api/v1/public/recipes (500) -> Error: Unable to find a valid association',
        ),
        rootErr.stack,
      );
    });

    it('wraps successful controller data via ResponseStructureInterceptor', async () => {
      const interceptor = new ResponseStructureInterceptor();
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ originalUrl: '/api/v1/public/recipes' }),
          getResponse: () => ({ statusCode: 200 }),
        }),
      } as unknown as ExecutionContext;

      const result = await lastValueFrom(
        interceptor.intercept(ctx, {
          handle: () =>
            of({
              data: [{ id: 'r1' }],
              meta: {
                totalItems: 1,
                page: 1,
                limit: 9,
                totalPages: 1,
                hasPrev: false,
                hasNext: false,
              },
            }),
        }),
      );

      expect(result).toEqual(
        expect.objectContaining({
          success: true,
          statusCode: 200,
          data: [{ id: 'r1' }],
          path: '/api/v1/public/recipes',
        }),
      );
    });
  });
});
