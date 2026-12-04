import type { RouteRecordRaw } from 'vue-router'
import { AuthMember } from '@/shared/enums/role.enum'

export const MemberRoutes: RouteRecordRaw[] = [
  {
    path: 'member/recipes',
    name: 'member-recipes',
    component: () => import('@/pages/member/MemberRecipesPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthMember,
      breadcrumb: 'My Recipes',
    },
  },
  {
    path: 'member/notifications',
    name: 'member-notifications',
    component: () => import('@/pages/member/MemberNotificationsPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthMember,
      breadcrumb: 'Notifications',
    },
  },
]
