import type { Routes } from '@nestjs/core';
import { MEMBER_ROLES } from '../../common/enums/domain.enums';
import { MemberModule } from './member.module';

export const MEMBER_ROUTE_POLICY = {
  prefix: '/member',
  pattern: /^\/member(\/|$)/,
  requireAuth: true,
  allowedRoles: MEMBER_ROLES,
};

export const memberRoutes: Routes = [
  {
    path: 'member',
    module: MemberModule,
  },
];
