import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { ref } from 'vue'
import type { ApiAuditEntry } from '@/api/types'
import { useAuthStore, type AuthUser } from '@/stores/auth'

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
  _startedAt?: number
}

interface RefreshResponseBody {
  accessToken?: string
  user?: AuthUser
  data?: {
    accessToken?: string
    user?: AuthUser
  }
}

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api/v1'

const AUTH_PUBLIC_PATHS = ['/auth/login', '/auth/register', '/auth/refresh']

export const apiAuditLogs = ref<ApiAuditEntry[]>([])

function pushAuditLog(entry: Omit<ApiAuditEntry, 'id' | 'timestamp'>): void {
  apiAuditLogs.value = [
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    },
    ...apiAuditLogs.value.slice(0, 49),
  ]
}

function isAuthEndpoint(url: string | undefined, paths: string[]): boolean {
  if (!url) return false
  return paths.some((path) => url.includes(path))
}

/** Bare client without interceptors for single-flight refresh and root /health probes. */
export const authClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
})

/** Primary CookShare API client with Pinia in-memory Bearer token and 401 refresh rotation. */
export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
})

let activeRefreshPromise: Promise<string> | null = null

async function requestTokenRefresh(): Promise<string> {
  if (!activeRefreshPromise) {
    activeRefreshPromise = authClient
      .post<RefreshResponseBody>('/auth/refresh')
      .then((res) => {
        const body = res.data
        const payload = body.data ?? body
        if (!payload.accessToken) {
          throw new Error('Refresh response did not include accessToken')
        }

        const authStore = useAuthStore()
        authStore.setSession(payload.accessToken, payload.user)
        return payload.accessToken
      })
      .catch((error) => {
        useAuthStore().clearSession()
        throw error
      })
      .finally(() => {
        activeRefreshPromise = null
      })
  }

  return activeRefreshPromise
}

api.interceptors.request.use((config) => {
  const trackedConfig = config as RetryableRequestConfig
  trackedConfig._startedAt = Date.now()
  if (!isAuthEndpoint(config.url, AUTH_PUBLIC_PATHS)) {
    const authStore = useAuthStore()
    if (authStore.accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${authStore.accessToken}`
    }
  }
  return config
})

api.interceptors.response.use(
  (response) => {
    const cfg = response.config as RetryableRequestConfig | undefined
    pushAuditLog({
      method: (cfg?.method ?? 'GET').toUpperCase(),
      url: cfg?.url ?? '',
      status: response.status,
      durationMs: cfg?._startedAt ? Date.now() - cfg._startedAt : undefined,
      ok: true,
      summary: 'OK',
    })
    return response
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined
    const status = error.response?.status

    pushAuditLog({
      method: (originalRequest?.method ?? 'GET').toUpperCase(),
      url: originalRequest?.url ?? '',
      status: status ?? 0,
      durationMs: originalRequest?._startedAt
        ? Date.now() - originalRequest._startedAt
        : undefined,
      ok: false,
      summary: error.message,
    })

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthEndpoint(originalRequest.url, [...AUTH_PUBLIC_PATHS, '/auth/logout'])
    ) {
      return Promise.reject(error)
    }

    originalRequest._retry = true
    const newAccessToken = await requestTokenRefresh()
    if (originalRequest.headers) {
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
    }
    return api(originalRequest)
  },
)

export default api
