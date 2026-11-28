import type { Routes } from '@nestjs/core';
import { ALL_AUTHENTICATED_ROLES } from '../../common/enums/domain.enums';
import { AuthModule } from './auth.module';

export const REFRESH_COOKIE_NAME = 'refresh_token';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';

export const AUTH_ROUTE_POLICIES = [
  {
    prefix: '/auth/register',
    pattern: /^\/auth\/register(\/|$)/,
    requireAuth: false,
    allowedRoles: undefined,
  },
  {
    prefix: '/auth/login',
    pattern: /^\/auth\/login(\/|$)/,
    requireAuth: false,
    allowedRoles: undefined,
  },
  {
    prefix: '/auth/refresh',
    pattern: /^\/auth\/refresh(\/|$)/,
    requireAuth: false,
    allowedRoles: undefined,
  },
  {
    prefix: '/auth/logout',
    pattern: /^\/auth\/logout(\/|$)/,
    requireAuth: false,
    allowedRoles: undefined,
  },
  {
    prefix: '/auth/me',
    pattern: /^\/auth\/me(\/|$)/,
    requireAuth: true,
    allowedRoles: ALL_AUTHENTICATED_ROLES,
  },
];

export const authRoutes: Routes = [
  {
    path: 'auth',
    module: AuthModule,
  },
];
