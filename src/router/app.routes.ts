import type { RouteRecordRaw } from 'vue-router';

export const AppRoutes: RouteRecordRaw[] = [
  { path: '', redirect: '/explore' },
  {
    path: 'explore',
    name: 'explore',
    component: () => import('@/pages/public/ExplorePage.vue'),
    meta: { breadcrumb: 'Explore' },
  },
  {
    path: 'recipes/:id',
    name: 'recipe-detail',
    component: () => import('@/pages/public/RecipeDetailPage.vue'),
    meta: { breadcrumb: 'Recipe Detail' },
  },
  {
    path: 'chefs/:id',
    name: 'chef-profile',
    component: () => import('@/pages/public/MemberProfilePage.vue'),
    meta: { breadcrumb: 'Chef Profile' },
  },
  {
    path: 'saved',
    name: 'saved-recipes',
    component: () => import('@/pages/user/SavedRecipesPage.vue'),
    meta: {
      requiresAuth: true,
      roles: ['USER', 'MEMBER', 'ADMIN'],
      breadcrumb: 'Saved Recipes',
    },
  },
  {
    path: 'profile',
    component: () => import('@/pages/account/ProfileLayoutPage.vue'),
    meta: {
      requiresAuth: true,
      roles: ['USER', 'MEMBER', 'ADMIN'],
      breadcrumb: 'Profile',
    },
    children: [
      { path: '', redirect: '/profile/info' },
      {
        path: 'info',
        name: 'profile-info',
        component: () => import('@/pages/account/PersonalInfoPage.vue'),
        meta: { breadcrumb: 'Personal Information' },
      },
      {
        path: 'security',
        name: 'profile-security',
        component: () => import('@/pages/account/PrivacySecurityPage.vue'),
        meta: { breadcrumb: 'Privacy & Security' },
      },
      {
        path: 'settings',
        name: 'profile-settings',
        component: () => import('@/pages/account/AccountSettingsPage.vue'),
        meta: { breadcrumb: 'Personal Settings' },
      },
      {
        path: 'feedback',
        name: 'profile-feedback',
        component: () => import('@/pages/account/SupportFeedbackPage.vue'),
        meta: { breadcrumb: 'Report & Feedback' },
      },
      {
        path: 'support',
        name: 'profile-support',
        component: () => import('@/pages/account/SupportFeedbackPage.vue'),
        meta: { breadcrumb: 'Help & Support' },
      },
    ],
  },
  {
    path: 'member/recipes',
    name: 'member-recipes',
    component: () => import('@/pages/member/MemberRecipesPage.vue'),
    meta: {
      requiresAuth: true,
      roles: ['MEMBER', 'ADMIN'],
      breadcrumb: 'My Recipes',
    },
  },
  {
    path: 'member/notifications',
    name: 'member-notifications',
    component: () => import('@/pages/member/MemberNotificationsPage.vue'),
    meta: {
      requiresAuth: true,
      roles: ['MEMBER', 'ADMIN'],
      breadcrumb: 'Notifications',
    },
  },
  {
    path: 'admin/users',
    name: 'admin-users',
    component: () => import('@/pages/admin/AdminUsersPage.vue'),
    meta: {
      requiresAuth: true,
      roles: ['ADMIN'],
      breadcrumb: 'User Table',
    },
  },
  {
    path: 'admin/recipes',
    name: 'admin-recipes',
    component: () => import('@/pages/admin/AdminRecipesPage.vue'),
    meta: {
      requiresAuth: true,
      roles: ['ADMIN'],
      breadcrumb: 'Food Table',
    },
  },
  {
    path: 'admin/reports',
    name: 'admin-reports',
    component: () => import('@/pages/admin/AdminReportsPage.vue'),
    meta: {
      requiresAuth: true,
      roles: ['ADMIN'],
      breadcrumb: 'Report Table',
    },
  },
  {
    path: 'admin/terminal',
    name: 'admin-terminal',
    component: () => import('@/pages/admin/AdminTerminalPage.vue'),
    meta: {
      requiresAuth: true,
      roles: ['ADMIN'],
      breadcrumb: 'Terminal',
    },
  },
]
