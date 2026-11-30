import { api } from '@/api/api'
import type {
  ApiSuccessEnvelope,
  Category,
  ChefProfile,
  CleanRecipeView,
  FollowEntry,
  PaginatedData,
  RecipeQueryParams,
  RecipeReviewsPayload,
  Tag,
} from '@/api/types'
import { PUBLIC_URLS } from './urls'
import { unwrapData, unwrapPaginated } from './unwrap'

export const publicApiService = {
  async listRecipes(
    params: RecipeQueryParams = {},
  ): Promise<PaginatedData<CleanRecipeView>> {
    const res = await api.get<ApiSuccessEnvelope<CleanRecipeView[]>>(
      PUBLIC_URLS.recipes,
      { params },
    )
    return unwrapPaginated(res.data)
  },

  async getRecipe(id: string): Promise<CleanRecipeView> {
    const res = await api.get<ApiSuccessEnvelope<CleanRecipeView>>(
      PUBLIC_URLS.recipeById(id),
    )
    return unwrapData(res.data)
  },

  async getRecipeReviews(id: string): Promise<RecipeReviewsPayload> {
    const res = await api.get<ApiSuccessEnvelope<RecipeReviewsPayload>>(
      PUBLIC_URLS.recipeReviews(id),
    )
    return unwrapData(res.data)
  },

  async listCategories(): Promise<Category[]> {
    const res = await api.get<ApiSuccessEnvelope<Category[]>>(
      PUBLIC_URLS.categories,
    )
    return unwrapData(res.data)
  },

  async listTags(): Promise<Tag[]> {
    const res = await api.get<ApiSuccessEnvelope<Tag[]>>(PUBLIC_URLS.tags)
    return unwrapData(res.data)
  },

  async getChefProfile(id: string): Promise<ChefProfile> {
    const res = await api.get<ApiSuccessEnvelope<ChefProfile>>(
      PUBLIC_URLS.chefById(id),
    )
    return unwrapData(res.data)
  },

  async getChefFollowers(id: string): Promise<FollowEntry[]> {
    const res = await api.get<ApiSuccessEnvelope<FollowEntry[]>>(
      PUBLIC_URLS.chefFollowers(id),
    )
    return unwrapData(res.data)
  },

  async getChefFollowing(id: string): Promise<FollowEntry[]> {
    const res = await api.get<ApiSuccessEnvelope<FollowEntry[]>>(
      PUBLIC_URLS.chefFollowing(id),
    )
    return unwrapData(res.data)
  },
}
