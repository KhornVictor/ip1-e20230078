import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import type { UserRole } from '@/api/types'
import { useNotification } from '@/composables/useNotification'
import { hydrateAuthSessionOnce } from '@/hooks/useAuthSession'
import { useAuthStore } from '@/stores/auth'
import AuthLayout from '@/components/layouts/AuthLayout.vue'
import AppShellLayout from '@/components/layouts/AppShellLayout.vue'
import { AuthRoutes } from './auth.routes'
import { AppRoutes } from './app.routes'

declare module 'vue-router' {
  interface RouteMeta {
    authMode?: 'login' | 'register'
    guestOnly?: boolean
    requiresAuth?: boolean
    roles?: UserRole[]
    breadcrumb?: string
  }
}

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: AuthLayout,
    children: [...AuthRoutes],
  },
  {
    path: '/',
    component: AppShellLayout,
    children: [...AppRoutes],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/explore',
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach(async (to) => {
  await hydrateAuthSessionOnce()
  const authStore = useAuthStore()

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return '/explore'
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  if (to.meta.roles && to.meta.roles.length > 0) {
    if (!authStore.hasRole(...to.meta.roles)) {
      const { notifyClientError } = useNotification()
      notifyClientError(
        `This page requires ${to.meta.roles.join(' or ')} permissions.`,
        'Access Restricted',
      )
      return '/explore'
    }
  }

  return true
})

export default router
