import { api } from '@/api/api'
import type {
  ApiSuccessEnvelope,
  CleanRecipeView,
  CreateRecipePayload,
  PaginatedData,
  RecipeQueryParams,
  UpdateRecipePayload,
} from '@/api/types'
import { MEMBER_URLS } from './urls'
import { unwrapData, unwrapPaginated } from './unwrap'

export const memberApiService = {
  async listOwnRecipes(
    params: RecipeQueryParams = {},
  ): Promise<PaginatedData<CleanRecipeView>> {
    const res = await api.get<ApiSuccessEnvelope<CleanRecipeView[]>>(
      MEMBER_URLS.recipes,
      { params },
    )
    return unwrapPaginated(res.data)
  },

  async createRecipe(payload: CreateRecipePayload): Promise<CleanRecipeView> {
    const res = await api.post<ApiSuccessEnvelope<CleanRecipeView>>(
      MEMBER_URLS.recipes,
      payload,
    )
    return unwrapData(res.data)
  },

  async updateRecipe(
    id: string,
    payload: UpdateRecipePayload,
  ): Promise<CleanRecipeView> {
    const res = await api.patch<ApiSuccessEnvelope<CleanRecipeView>>(
      MEMBER_URLS.recipeById(id),
      payload,
    )
    return unwrapData(res.data)
  },

  async deleteRecipe(id: string): Promise<{ deleted: boolean; id: string }> {
    const res = await api.delete<
      ApiSuccessEnvelope<{ deleted: boolean; id: string }>
    >(MEMBER_URLS.recipeById(id))
    return unwrapData(res.data)
  },
}
