import axios from 'axios'
import { api } from '@/api/api'
import type {
  AdminModerationReport,
  AdminUserRecord,
  ApiSuccessEnvelope,
  Category,
  CleanRecipeView,
  PaginatedData,
  RecipeQueryParams,
  RecipeStatus,
  ReportStatus,
  Tag,
  UpdateRecipePayload,
  UserRole,
} from '@/api/types'
import { ADMIN_URLS } from './urls'
import { unwrapData, unwrapPaginated } from './unwrap'

export const adminApiService = {
  async listUsers(params: {
    q?: string
    page?: number
    limit?: number
  } = {}): Promise<PaginatedData<AdminUserRecord>> {
    const res = await api.get<ApiSuccessEnvelope<AdminUserRecord[]>>(
      ADMIN_URLS.users,
      { params },
    )
    return unwrapPaginated(res.data)
  },

  async updateUserRole(id: string, role: UserRole): Promise<AdminUserRecord> {
    const res = await api.patch<ApiSuccessEnvelope<AdminUserRecord>>(
      ADMIN_URLS.userRole(id),
      { role },
    )
    return unwrapData(res.data)
  },

  async createCategory(payload: {
    name: string
    description?: string
  }): Promise<Category> {
    const res = await api.post<ApiSuccessEnvelope<Category>>(
      ADMIN_URLS.categories,
      payload,
    )
    return unwrapData(res.data)
  },

  async deleteCategory(id: string): Promise<{ deleted: boolean }> {
    const res = await api.delete<ApiSuccessEnvelope<{ deleted: boolean }>>(
      ADMIN_URLS.categoryById(id),
    )
    return unwrapData(res.data)
  },

  async createTag(name: string): Promise<Tag> {
    const res = await api.post<ApiSuccessEnvelope<Tag>>(ADMIN_URLS.tags, {
      name,
    })
    return unwrapData(res.data)
  },

  async deleteTag(id: string): Promise<{ deleted: boolean }> {
    const res = await api.delete<ApiSuccessEnvelope<{ deleted: boolean }>>(
      ADMIN_URLS.tagById(id),
    )
    return unwrapData(res.data)
  },

  async listRecipes(
    params: RecipeQueryParams = {},
  ): Promise<PaginatedData<CleanRecipeView>> {
    const res = await api.get<ApiSuccessEnvelope<CleanRecipeView[]>>(
      ADMIN_URLS.recipes,
      { params },
    )
    return unwrapPaginated(res.data)
  },

  async getRecipe(id: string): Promise<CleanRecipeView> {
    const res = await api.get<ApiSuccessEnvelope<CleanRecipeView>>(
      ADMIN_URLS.recipeById(id),
    )
    return unwrapData(res.data)
  },

  async updateRecipe(
    id: string,
    payload: UpdateRecipePayload,
  ): Promise<CleanRecipeView> {
    const res = await api.patch<ApiSuccessEnvelope<CleanRecipeView>>(
      ADMIN_URLS.recipeById(id),
      payload,
    )
    return unwrapData(res.data)
  },

  async updateRecipeStatus(
    id: string,
    status: RecipeStatus,
  ): Promise<CleanRecipeView> {
    const res = await api.patch<ApiSuccessEnvelope<CleanRecipeView>>(
      ADMIN_URLS.recipeStatus(id),
      { status },
    )
    return unwrapData(res.data)
  },

  async deleteRecipe(id: string): Promise<{ deleted: boolean; id: string }> {
    const res = await api.delete<
      ApiSuccessEnvelope<{ deleted: boolean; id: string }>
    >(ADMIN_URLS.recipeById(id))
    return unwrapData(res.data)
  },

  async deleteReview(reviewId: string): Promise<{ deleted: boolean }> {
    const res = await api.delete<ApiSuccessEnvelope<{ deleted: boolean }>>(
      ADMIN_URLS.reviewById(reviewId),
    )
    return unwrapData(res.data)
  },

  async listReports(params: {
    status?: ReportStatus
    page?: number
    limit?: number
  } = {}): Promise<PaginatedData<AdminModerationReport>> {
    const res = await api.get<ApiSuccessEnvelope<AdminModerationReport[]>>(
      ADMIN_URLS.moderation,
      { params },
    )
    return unwrapPaginated(res.data)
  },

  async moderateReport(
    id: string,
    action: 'HIDE_RECIPE' | 'DISMISS',
  ): Promise<AdminModerationReport> {
    const res = await api.patch<ApiSuccessEnvelope<AdminModerationReport>>(
      ADMIN_URLS.moderationById(id),
      { action },
    )
    return unwrapData(res.data)
  },

  async checkHealth(): Promise<{ status: string; timestamp: string }> {
    const healthBase = import.meta.env.VITE_API_ORIGIN || ''
    const res = await axios.get<
      ApiSuccessEnvelope<{ status: string; timestamp: string }>
    >(`${healthBase}/health`)
    return unwrapData(res.data)
  },
}
