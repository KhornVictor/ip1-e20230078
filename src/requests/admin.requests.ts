import type {
  RecipeQueryParams,
  RecipeStatus,
  ReportStatus,
  UpdateRecipePayload,
  UserRole,
} from '@/api/types'
import { fetchWithCache, invalidateCache } from '@/hooks/useQueryCache'
import { adminApiService } from '@/services/admin.service'

export const adminRequests = {
  async listUsers(params: { q?: string; page?: number; limit?: number } = {}, force = false) {
    return fetchWithCache(
      `admin:users:${JSON.stringify(params)}`,
      () => adminApiService.listUsers(params),
      { ttlMs: 15_000, force },
    )
  },

  async changeUserRole(id: string, role: UserRole) {
    const res = await adminApiService.updateUserRole(id, role)
    invalidateCache('admin:users:')
    return res
  },

  async listRecipes(params: RecipeQueryParams = {}, force = false) {
    return fetchWithCache(
      `admin:recipes:${JSON.stringify(params)}`,
      () => adminApiService.listRecipes(params),
      { ttlMs: 15_000, force },
    )
  },

  async setRecipeStatus(id: string, status: RecipeStatus) {
    const res = await adminApiService.updateRecipeStatus(id, status)
    invalidateCache('admin:recipes:')
    invalidateCache('recipes:')
    return res
  },

  async updateRecipe(id: string, payload: UpdateRecipePayload) {
    const res = await adminApiService.updateRecipe(id, payload)
    invalidateCache('admin:recipes:')
    invalidateCache('recipes:')
    return res
  },

  async deleteRecipe(id: string) {
    const res = await adminApiService.deleteRecipe(id)
    invalidateCache('admin:recipes:')
    invalidateCache('recipes:')
    return res
  },

  async deleteReview(reviewId: string, recipeId: string) {
    const res = await adminApiService.deleteReview(reviewId)
    invalidateCache(`recipes:reviews:${recipeId}`)
    invalidateCache('recipes:detail:')
    return res
  },

  async createCategory(payload: { name: string; description?: string }) {
    const res = await adminApiService.createCategory(payload)
    invalidateCache('taxonomy:')
    return res
  },

  async deleteCategory(id: string) {
    const res = await adminApiService.deleteCategory(id)
    invalidateCache('taxonomy:')
    return res
  },

  async createTag(name: string) {
    const res = await adminApiService.createTag(name)
    invalidateCache('taxonomy:')
    return res
  },

  async deleteTag(id: string) {
    const res = await adminApiService.deleteTag(id)
    invalidateCache('taxonomy:')
    return res
  },

  async listReports(params: { status?: ReportStatus; page?: number; limit?: number } = {}, force = false) {
    return fetchWithCache(
      `admin:reports:${JSON.stringify(params)}`,
      () => adminApiService.listReports(params),
      { ttlMs: 15_000, force },
    )
  },

  async moderateReport(id: string, action: 'HIDE_RECIPE' | 'DISMISS') {
    const res = await adminApiService.moderateReport(id, action)
    invalidateCache('admin:reports:')
    invalidateCache('admin:recipes:')
    invalidateCache('recipes:')
    return res
  },

  async pingHealth() {
    return adminApiService.checkHealth()
  },
}
