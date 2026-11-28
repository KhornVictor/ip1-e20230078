import { ForbiddenException, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../interfaces/auth-request.interface';
import { findRoleRoutePolicy } from './route-rules';

/**
 * Flowchart Stage 3: Routes (Middleware Authorization).
 * Validates authenticated user's role against the 4-tier route policy
 * (/admin, /member, /user, /public) before entering Guards and Controllers.
 */
@Injectable()
export class RouteAuthorizationMiddleware implements NestMiddleware {
  use(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
    req.pipelineTrace = [
      ...(req.pipelineTrace ?? []),
      'middleware:route-authorization',
    ];

    const policy = findRoleRoutePolicy(req.originalUrl);
    if (policy?.allowedRoles?.length) {
      if (!req.user || !policy.allowedRoles.includes(req.user.role)) {
        throw new ForbiddenException(
          `Access denied for route prefix "${policy.prefix}"`,
        );
      }
    }

    next();
  }
}
