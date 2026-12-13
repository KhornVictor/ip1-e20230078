import type { Routes } from '@nestjs/core';
import {
  ALL_AUTHENTICATED_ROLES,
  MEMBER_ROLES,
} from '../../common/enums/domain.enums';
import { FileModule } from './file.module';

export const FILE_ROUTE_POLICIES = [
  {
    prefix: '/file/user',
    pattern: /^\/file\/user(\/|$)/,
    requireAuth: true,
    allowedRoles: ALL_AUTHENTICATED_ROLES,
  },
  {
    prefix: '/file/food',
    pattern: /^\/file\/food(\/|$)/,
    requireAuth: true,
    allowedRoles: MEMBER_ROLES,
  },
  {
    prefix: '/file/users',
    pattern: /^\/file\/users(\/|$)/,
    requireAuth: false,
    allowedRoles: undefined,
  },
  {
    prefix: '/file/foods',
    pattern: /^\/file\/foods(\/|$)/,
    requireAuth: false,
    allowedRoles: undefined,
  },
  {
    prefix: '/file/id',
    pattern: /^\/file\/id(\/|$)/,
    requireAuth: false,
    allowedRoles: undefined,
  },
  {
    prefix: '/file/meta',
    pattern: /^\/file\/meta(\/|$)/,
    requireAuth: false,
    allowedRoles: undefined,
  },
];

export const fileRoutes: Routes = [
  {
    path: 'file',
    module: FileModule,
  },
];
