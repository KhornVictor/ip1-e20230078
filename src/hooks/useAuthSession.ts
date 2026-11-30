import { computed } from 'vue'
import { authApiService } from '@/services/auth.service'
import { useAuthStore } from '@/stores/auth'
import { invalidateCache } from './useQueryCache'

let initialHydrationPromise: Promise<void> | null = null

export async function hydrateAuthSessionOnce(): Promise<void> {
  const authStore = useAuthStore()
  if (authStore.hydrated) return
  if (initialHydrationPromise) return initialHydrationPromise

  initialHydrationPromise = authApiService
    .refresh()
    .then((session) => {
      authStore.setSession(session.accessToken, session.user)
    })
    .catch(() => {
      authStore.clearSession()
    })
    .finally(() => {
      initialHydrationPromise = null
    })

  return initialHydrationPromise
}

export function useAuthSession() {
  const authStore = useAuthStore()

  const role = computed(() => authStore.currentRole)
  const user = computed(() => authStore.user)
  const isAuthenticated = computed(() => authStore.isAuthenticated)
  const isMemberOrAdmin = computed(() => authStore.hasRole('MEMBER', 'ADMIN'))
  const isAdmin = computed(() => authStore.hasRole('ADMIN'))

  async function loginWithCredentials(email: string, password: string) {
    const session = await authApiService.login(email, password)
    authStore.setSession(session.accessToken, session.user)
    invalidateCache()
    return session
  }

  async function registerAccount(
    name: string,
    email: string,
    password: string,
  ) {
    const session = await authApiService.register(name, email, password)
    authStore.setSession(session.accessToken, session.user)
    invalidateCache()
    return session
  }

  async function refreshSession() {
    const session = await authApiService.refresh()
    authStore.setSession(session.accessToken, session.user)
    return session
  }

  async function logoutSession() {
    try {
      await authApiService.logout()
    } finally {
      authStore.clearSession()
      invalidateCache()
    }
  }

  return {
    role,
    user,
    isAuthenticated,
    isMemberOrAdmin,
    isAdmin,
    loginWithCredentials,
    registerAccount,
    refreshSession,
    logoutSession,
  }
}
