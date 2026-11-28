import type { Routes } from '@nestjs/core';
import { ADMIN_ROLES } from '../../common/enums/domain.enums';
import { AdminModule } from './admin.module';

export const ADMIN_ROUTE_POLICY = {
  prefix: '/admin',
  pattern: /^\/admin(\/|$)/,
  requireAuth: true,
  allowedRoles: ADMIN_ROLES,
};

export const adminRoutes: Routes = [
  {
    path: 'admin',
    module: AdminModule,
  },
];
