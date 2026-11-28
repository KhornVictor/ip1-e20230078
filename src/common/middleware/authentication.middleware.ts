import {
  Inject,
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { NextFunction, Response } from 'express';
import jwtConfig, { type JwtConfig } from '../../config/jwt.config';
import { UserRole } from '../enums/domain.enums';
import type {
  AuthenticatedRequest,
  JwtUserPayload,
} from '../interfaces/auth-request.interface';
import { findRoleRoutePolicy } from './route-rules';

const VALID_ROLES = new Set<string>(Object.values(UserRole));

/**
 * Flowchart Stage 2: Middleware (Authentication).
 * Uses role route policies to permit Public routes without a token while
 * strictly requiring and verifying Bearer JWTs on User, Member, and Admin routes.
 */
@Injectable()
export class AuthenticationMiddleware implements NestMiddleware {
  constructor(
    private readonly jwtService: JwtService,
    @Inject(jwtConfig.KEY) private readonly jwtSettings: JwtConfig,
  ) {}

  async use(
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    req.pipelineTrace = ['middleware:authentication'];
    const policy = findRoleRoutePolicy(req.originalUrl);
    const isPublicRoute = policy ? !policy.requireAuth : false;
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      if (isPublicRoute) {
        next();
        return;
      }
      throw new UnauthorizedException('Authentication token is required');
    }

    const [scheme, token] = authHeader.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException(
        'Authorization header must follow "Bearer <token>" format',
      );
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtUserPayload>(token, {
        secret: this.jwtSettings.secret,
      });

      if (!payload?.sub || !payload?.role || !VALID_ROLES.has(payload.role)) {
        throw new UnauthorizedException('Invalid authentication token payload');
      }

      req.user = {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        role: payload.role,
      };
      next();
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException(
        'Invalid or expired authentication token',
      );
    }
  }
}
