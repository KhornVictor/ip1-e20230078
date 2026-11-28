import type { Routes } from '@nestjs/core';
import { ALL_AUTHENTICATED_ROLES } from '../../common/enums/domain.enums';
import { UserModule } from './user.module';

export const USER_ROUTE_POLICY = {
  prefix: '/user',
  pattern: /^\/user(\/|$)/,
  requireAuth: true,
  allowedRoles: ALL_AUTHENTICATED_ROLES,
};

export const userRoutes: Routes = [
  {
    path: 'user',
    module: UserModule,
  },
];
