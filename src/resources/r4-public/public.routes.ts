import type { Routes } from '@nestjs/core';
import { PublicModule } from './public.module';

export const PUBLIC_ROUTE_POLICY = {
  prefix: '/public',
  pattern: /^\/public(\/|$)/,
  requireAuth: false,
  allowedRoles: undefined,
};

export const publicRoutes: Routes = [
  {
    path: 'public',
    module: PublicModule,
  },
];
