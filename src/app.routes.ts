import type { Routes } from '@nestjs/core';
import {
  RESOURCE_ROLE_POLICIES,
  resourceRoutes,
  type RoutePolicyConfig,
} from './resources/resource.routes';

export type RoleRoutePolicy = RoutePolicyConfig;

export const APP_ROLE_ROUTE_POLICIES: RoleRoutePolicy[] = [
  {
    prefix: '/',
    pattern: /^\/$/,
    requireAuth: false,
  },
  {
    prefix: '/health',
    pattern: /^\/health$/,
    requireAuth: false,
  },
  ...RESOURCE_ROLE_POLICIES,
];

export const appRoutes: Routes = [...resourceRoutes];
