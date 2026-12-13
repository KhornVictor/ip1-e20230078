import { api } from '@/api/api'
import type {
  ApiSuccessEnvelope,
  AuthUser,
  CleanRecipeView,
  ReviewItem,
  UserAvatarUploadResult,
} from '@/api/types'
import { FILE_URLS, USER_URLS } from './urls'
import { unwrapData } from './unwrap'

export const userApiService = {
  async getProfile(): Promise<AuthUser> {
    const res = await api.get<ApiSuccessEnvelope<AuthUser>>(USER_URLS.me)
    return unwrapData(res.data)
  },

  async updateProfile(
    payload: string | { name: string; avatarUrl?: string | null; avatarFileId?: string | null },
  ): Promise<AuthUser> {
    const body = typeof payload === 'string' ? { name: payload } : payload
    const res = await api.patch<ApiSuccessEnvelope<AuthUser>>(USER_URLS.me, body)
    return unwrapData(res.data)
  },

  async uploadAvatar(file: File): Promise<UserAvatarUploadResult> {
    const formData = new FormData()
    formData.append('file', file)
    const res = await api.post<ApiSuccessEnvelope<UserAvatarUploadResult>>(
      FILE_URLS.userAvatar,
      formData,
    )
    return unwrapData(res.data)
  },

  async removeAvatar(): Promise<AuthUser> {
    const res = await api.delete<ApiSuccessEnvelope<AuthUser>>(FILE_URLS.userAvatar)
    return unwrapData(res.data)
  },

  async listFavorites(): Promise<CleanRecipeView[]> {
    const res = await api.get<ApiSuccessEnvelope<CleanRecipeView[]>>(
      USER_URLS.favorites,
    )
    return unwrapData(res.data)
  },

  async toggleFavorite(
    recipeId: string,
  ): Promise<{ recipeId?: string; favorited: boolean; favoriteCount?: number }> {
    const res = await api.post<
      ApiSuccessEnvelope<{ recipeId?: string; favorited: boolean; favoriteCount?: number }>
    >(USER_URLS.favoriteRecipe(recipeId))
    return unwrapData(res.data)
  },

  async removeFavorite(recipeId: string): Promise<{ favorited: boolean }> {
    const res = await api.delete<ApiSuccessEnvelope<{ favorited: boolean }>>(
      USER_URLS.favoriteRecipe(recipeId),
    )
    return unwrapData(res.data)
  },

  async createReview(
    recipeId: string,
    payload: { rating?: number | null; comment?: string; parentId?: string | null },
  ): Promise<ReviewItem> {
    const res = await api.post<ApiSuccessEnvelope<ReviewItem>>(
      USER_URLS.recipeReviews(recipeId),
      payload,
    )
    return unwrapData(res.data)
  },

  async upsertReview(
    recipeId: string,
    payload: { rating?: number | null; comment?: string; parentId?: string | null },
  ): Promise<ReviewItem> {
    return this.createReview(recipeId, payload)
  },

  async deleteReview(
    recipeId: string,
    reviewId: string,
  ): Promise<{ deleted: boolean; id: string }> {
    const res = await api.delete<ApiSuccessEnvelope<{ deleted: boolean; id: string }>>(
      USER_URLS.recipeReviewById(recipeId, reviewId),
    )
    return unwrapData(res.data)
  },

  async toggleFollowChef(chefId: string): Promise<{ following: boolean }> {
    const res = await api.post<ApiSuccessEnvelope<{ following: boolean }>>(
      USER_URLS.followChef(chefId),
    )
    return unwrapData(res.data)
  },

  async reportRecipe(
    recipeId: string,
    payload: { reason: string; violationCategory?: string },
  ): Promise<{ id: string; status: string }> {
    const res = await api.post<
      ApiSuccessEnvelope<{ id: string; status: string }>
    >(USER_URLS.reportRecipe(recipeId), payload)
    return unwrapData(res.data)
  },
}
