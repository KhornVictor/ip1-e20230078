import { AuthUserOnly } from '@/shared/enums/role.enum'
import type { RouteRecordRaw } from 'vue-router'

export const UserRoutes: RouteRecordRaw[] = [
  {
    path: 'saved',
    name: 'saved-recipes',
    component: () => import('@/pages/user/SavedRecipesPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthUserOnly,
      breadcrumb: 'Saved Recipes',
    },
  },
  {
    path: 'settings',
    component: () => import('@/pages/account/ProfileLayoutPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthUserOnly,
      breadcrumb: 'Settings',
    },
    children: [
      { path: '', redirect: '/settings/info' },
      {
        path: 'info',
        name: 'settings-info',
        component: () => import('@/pages/account/PersonalInfoPage.vue'),
        meta: { breadcrumb: 'Personal Information' },
      },
      {
        path: 'security',
        name: 'settings-security',
        component: () => import('@/pages/account/PrivacySecurityPage.vue'),
        meta: { breadcrumb: 'Privacy & Security' },
      },
      {
        path: 'settings',
        name: 'settings-account',
        component: () => import('@/pages/account/AccountSettingsPage.vue'),
        meta: { breadcrumb: 'Personal Settings' },
      },
      {
        path: 'feedback',
        name: 'settings-feedback',
        component: () => import('@/pages/account/SupportFeedbackPage.vue'),
        meta: { breadcrumb: 'Report & Feedback' },
      },
      {
        path: 'support',
        name: 'settings-support',
        component: () => import('@/pages/account/SupportFeedbackPage.vue'),
        meta: { breadcrumb: 'Help & Support' },
      },
    ],
  },
]
