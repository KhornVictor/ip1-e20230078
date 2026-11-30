import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/api/api'
import type { AuthUser, UserRole, ViewerRole } from '@/api/types'

export type { AuthUser }

export interface AuthSessionPayload {
  accessToken: string
  user?: AuthUser
}

interface ApiEnvelope<T> {
  data?: T
}

function unwrapPayload<T>(raw: ApiEnvelope<T> | T): T {
  if (raw && typeof raw === 'object' && 'data' in raw && raw.data !== undefined) {
    return raw.data
  }
  return raw as T
}

export const useAuthStore = defineStore('auth', () => {
  // Stored solely in reactive Pinia memory (never localStorage/sessionStorage) to block XSS token theft.
  const accessToken = ref<string | null>(null)
  const user = ref<AuthUser | null>(null)
  const hydrated = ref(false)

  const isAuthenticated = computed(() => Boolean(accessToken.value && user.value))
  const currentRole = computed<ViewerRole>(() =>
    user.value && accessToken.value ? user.value.role : 'PUBLIC',
  )

  function setAccessToken(token: string | null) {
    accessToken.value = token
  }

  function setSession(token: string, nextUser?: AuthUser | null) {
    accessToken.value = token
    if (nextUser !== undefined) {
      user.value = nextUser
    }
    hydrated.value = true
  }

  function clearSession() {
    accessToken.value = null
    user.value = null
    hydrated.value = true
  }

  function hasRole(...allowed: UserRole[]): boolean {
    if (!user.value || !accessToken.value) return false
    return allowed.includes(user.value.role)
  }

  async function login(email: string, password: string): Promise<AuthSessionPayload> {
    const res = await api.post<ApiEnvelope<AuthSessionPayload> | AuthSessionPayload>(
      '/auth/login',
      { email, password },
    )
    const payload = unwrapPayload(res.data)
    setSession(payload.accessToken, payload.user)
    return payload
  }

  async function register(name: string, email: string, password: string): Promise<AuthSessionPayload> {
    const res = await api.post<ApiEnvelope<AuthSessionPayload> | AuthSessionPayload>(
      '/auth/register',
      { name, email, password },
    )
    const payload = unwrapPayload(res.data)
    setSession(payload.accessToken, payload.user)
    return payload
  }

  async function fetchMe(): Promise<AuthUser> {
    const res = await api.get<ApiEnvelope<AuthUser> | AuthUser>('/auth/me')
    const profile = unwrapPayload(res.data)
    user.value = profile
    return profile
  }

  async function logout(): Promise<void> {
    try {
      await api.post('/auth/logout')
    } finally {
      clearSession()
    }
  }

  return {
    accessToken,
    user,
    hydrated,
    isAuthenticated,
    currentRole,
    setAccessToken,
    setSession,
    clearSession,
    hasRole,
    login,
    register,
    fetchMe,
    logout,
  }
})
