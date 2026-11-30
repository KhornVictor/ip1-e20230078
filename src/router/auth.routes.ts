import type { RouteRecordRaw } from 'vue-router';

export const AuthRoutes: RouteRecordRaw[] = [
  {
    path: 'login',
    name: 'login',
    component: () => import('@/pages/public/AuthPage.vue'),
    meta: { authMode: 'login', guestOnly: true, breadcrumb: 'Login' },
  },
  {
    path: 'register',
    name: 'register',
    component: () => import('@/pages/public/AuthPage.vue'),
    meta: { authMode: 'register', guestOnly: true, breadcrumb: 'Register' },
  },
];
