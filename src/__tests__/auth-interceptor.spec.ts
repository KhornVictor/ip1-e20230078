import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { AxiosAdapter, AxiosResponse } from 'axios'
import { api, authClient } from '../api/api'
import { useAuthStore } from '../stores/auth'

function extractCookieValue(rawCookieHeader: string | string[] | undefined, name: string): string {
  const cookies = Array.isArray(rawCookieHeader) ? rawCookieHeader : rawCookieHeader ? [rawCookieHeader] : []
  const match = cookies.find((c) => c.startsWith(`${name}=`))
  return match ? match.split(';')[0] ?? '' : ''
}

describe('Hybrid Auth Frontend Store & Axios 401 Interceptor', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('stores accessToken in Pinia memory without writing to localStorage', () => {
    const authStore = useAuthStore()
    authStore.setSession('jwt-access-123', {
      id: 'u-1',
      email: 'chef@cookshare.test',
      name: 'Chef Sokha',
      role: 'MEMBER',
    })

    expect(authStore.accessToken).toBe('jwt-access-123')
    expect(authStore.isAuthenticated).toBe(true)
    expect(window.localStorage.length).toBe(0)
    expect(api.defaults.withCredentials).toBe(true)
    expect(extractCookieValue('refresh_token=abc; Path=/api/v1/auth; HttpOnly', 'refresh_token')).toBe(
      'refresh_token=abc',
    )
  })

  it('intercepts concurrent 401s, calls POST /auth/refresh once, updates Pinia, and retries requests', async () => {
    const authStore = useAuthStore()
    authStore.setSession('expired-token-1', {
      id: 'u-1',
      email: 'chef@cookshare.test',
      name: 'Chef Sokha',
      role: 'MEMBER',
    })

    const refreshSpy = vi.spyOn(authClient, 'post').mockResolvedValueOnce({
      data: {
        data: {
          accessToken: 'fresh-token-2',
          user: {
            id: 'u-1',
            email: 'chef@cookshare.test',
            name: 'Chef Sokha',
            role: 'MEMBER',
          },
        },
      },
    } as AxiosResponse)

    const adapterSpy = vi.fn<AxiosAdapter>(async (config) => {
      const authHeader = config.headers?.Authorization
      if (authHeader === 'Bearer expired-token-1') {
        throw {
          isAxiosError: true,
          config,
          response: { status: 401, data: { message: 'Token expired' } },
        }
      }

      return {
        data: { success: true, okFor: config.url, tokenUsed: authHeader },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    })

    api.defaults.adapter = adapterSpy

    const [resA, resB] = await Promise.all([
      api.get('/member/recipes'),
      api.get('/user/favorites'),
    ])

    expect(refreshSpy).toHaveBeenCalledTimes(1)
    expect(refreshSpy).toHaveBeenCalledWith('/auth/refresh')
    expect(authStore.accessToken).toBe('fresh-token-2')
    expect(resA.data).toEqual({
      success: true,
      okFor: '/member/recipes',
      tokenUsed: 'Bearer fresh-token-2',
    })
    expect(resB.data).toEqual({
      success: true,
      okFor: '/user/favorites',
      tokenUsed: 'Bearer fresh-token-2',
    })
  })

  it('clears Pinia session if refresh token rotation fails with 401', async () => {
    const authStore = useAuthStore()
    authStore.setSession('expired-token-1', {
      id: 'u-1',
      email: 'chef@cookshare.test',
      name: 'Chef Sokha',
      role: 'USER',
    })

    vi.spyOn(authClient, 'post').mockRejectedValueOnce(new Error('Refresh reused'))
    api.defaults.adapter = vi.fn<AxiosAdapter>(async (config) => {
      throw {
        isAxiosError: true,
        config,
        response: { status: 401 },
      }
    })

    await expect(api.get('/auth/me')).rejects.toThrow('Refresh reused')
    expect(authStore.accessToken).toBeNull()
    expect(authStore.user).toBeNull()
    expect(authStore.isAuthenticated).toBe(false)
  })
})
