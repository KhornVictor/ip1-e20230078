import type { RouteRecordRaw } from 'vue-router'
import { AuthAdmin } from '@/shared/enums/role.enum'

export const AdminRoutes: RouteRecordRaw[] = [
  {
    path: 'admin/users',
    name: 'admin-users',
    component: () => import('@/pages/admin/AdminUsersPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthAdmin,
      breadcrumb: 'User Table',
    },
  },
  {
    path: 'admin/recipes',
    name: 'admin-recipes',
    component: () => import('@/pages/admin/AdminRecipesPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthAdmin,
      breadcrumb: 'Food Table',
    },
  },
  {
    path: 'admin/reports',
    name: 'admin-reports',
    component: () => import('@/pages/admin/AdminReportsPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthAdmin,
      breadcrumb: 'Report Table',
    },
  },
  {
    path: 'admin/terminal',
    name: 'admin-terminal',
    component: () => import('@/pages/admin/AdminTerminalPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthAdmin,
      breadcrumb: 'Terminal',
    },
  },
]
