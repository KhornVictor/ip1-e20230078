import type { Routes } from '@nestjs/core';
import type { UserRole } from '../common/enums/domain.enums';
import { ADMIN_ROUTE_POLICY, adminRoutes } from './r1-admin/admin.routes';
import { MEMBER_ROUTE_POLICY, memberRoutes } from './r2-member/member.routes';
import { USER_ROUTE_POLICY, userRoutes } from './r3-user/user.routes';
import { PUBLIC_ROUTE_POLICY, publicRoutes } from './r4-public/public.routes';
import { AUTH_ROUTE_POLICIES, authRoutes } from './r5-auth/auth.routes';
import { FILE_ROUTE_POLICIES, fileRoutes } from './r6-file/file.routes';

export const API_VERSION_PATH = 'api/v1';
export const API_VERSION_PREFIX = `/${API_VERSION_PATH}`;

export interface RoutePolicyConfig {
  prefix: string;
  pattern: RegExp;
  requireAuth: boolean;
  allowedRoles?: UserRole[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function withVersionPrefix(policy: RoutePolicyConfig): RoutePolicyConfig {
  const fullPrefix = `${API_VERSION_PREFIX}${policy.prefix}`;
  return {
    ...policy,
    prefix: fullPrefix,
    pattern: new RegExp(`^${escapeRegExp(fullPrefix)}(/|$)`),
  };
}

export const RESOURCE_ROLE_POLICIES: RoutePolicyConfig[] = [
  ADMIN_ROUTE_POLICY,
  MEMBER_ROUTE_POLICY,
  USER_ROUTE_POLICY,
  PUBLIC_ROUTE_POLICY,
  ...AUTH_ROUTE_POLICIES,
  ...FILE_ROUTE_POLICIES,
].map(withVersionPrefix);

export const resourceRoutes: Routes = [
  {
    path: API_VERSION_PATH,
    children: [
      ...adminRoutes,
      ...memberRoutes,
      ...userRoutes,
      ...publicRoutes,
      ...authRoutes,
      ...fileRoutes,
    ],
  },
];
