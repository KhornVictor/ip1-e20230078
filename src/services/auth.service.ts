import { api, authClient } from '@/api/api'
import type { ApiSuccessEnvelope, AuthUser } from '@/api/types'
import { AUTH_URLS } from './urls'
import { unwrapData } from './unwrap'

export interface AuthSessionPayload {
  accessToken: string
  user: AuthUser
}

export const authApiService = {
  async login(email: string, password: string): Promise<AuthSessionPayload> {
    const res = await api.post<ApiSuccessEnvelope<AuthSessionPayload>>(
      AUTH_URLS.login,
      { email, password },
    )
    return unwrapData(res.data)
  },

  async register(
    name: string,
    email: string,
    password: string,
  ): Promise<AuthSessionPayload> {
    const res = await api.post<ApiSuccessEnvelope<AuthSessionPayload>>(
      AUTH_URLS.register,
      { name, email, password },
    )
    return unwrapData(res.data)
  },

  async refresh(): Promise<AuthSessionPayload> {
    const res = await authClient.post<ApiSuccessEnvelope<AuthSessionPayload>>(
      AUTH_URLS.refresh,
    )
    return unwrapData(res.data)
  },

  async logout(): Promise<{ loggedOut: boolean }> {
    const res = await api.post<ApiSuccessEnvelope<{ loggedOut: boolean }>>(
      AUTH_URLS.logout,
    )
    return unwrapData(res.data)
  },

  async getMe(): Promise<AuthUser> {
    const res = await api.get<ApiSuccessEnvelope<AuthUser>>(AUTH_URLS.me)
    return unwrapData(res.data)
  },
}
