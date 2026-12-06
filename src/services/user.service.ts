import { api } from '@/api/api'
import type {
  ApiSuccessEnvelope,
  AuthUser,
  CleanRecipeView,
  ReviewItem,
} from '@/api/types'
import { USER_URLS } from './urls'
import { unwrapData } from './unwrap'

export const userApiService = {
  async getProfile(): Promise<AuthUser> {
    const res = await api.get<ApiSuccessEnvelope<AuthUser>>(USER_URLS.me)
    return unwrapData(res.data)
  },

  async updateProfile(name: string): Promise<AuthUser> {
    const res = await api.patch<ApiSuccessEnvelope<AuthUser>>(USER_URLS.me, {
      name,
    })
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

  async upsertReview(
    recipeId: string,
    payload: { rating: number; comment?: string },
  ): Promise<ReviewItem> {
    const res = await api.post<ApiSuccessEnvelope<ReviewItem>>(
      USER_URLS.recipeReviews(recipeId),
      payload,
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
