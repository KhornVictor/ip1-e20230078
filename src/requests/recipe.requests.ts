import type {
  Category,
  ChefProfile,
  CleanRecipeView,
  CreateRecipePayload,
  FollowEntry,
  PaginatedData,
  PaginationMeta,
  RecipeQueryParams,
  RecipeReviewsPayload,
  Tag,
  UpdateRecipePayload,
  ViewerRole,
} from '@/api/types'
import {
  fetchWithCache,
  getCachedValue,
  invalidateCache,
  setCachedValue,
} from '@/hooks/useQueryCache'
import { adminApiService } from '@/services/admin.service'
import { memberApiService } from '@/services/member.service'
import { publicApiService } from '@/services/public.service'
import { userApiService } from '@/services/user.service'

const EXPLORE_CACHE_TTL_MS = 5 * 60_000

export interface ExploreFeedSnapshot {
  items: CleanRecipeView[]
  meta: PaginationMeta
  lastLoadedPage: number
  scrollTop: number
}

export function buildExploreFeedCacheKey(
  role: ViewerRole,
  params: Omit<RecipeQueryParams, 'page' | 'limit'>,
): string {
  return `recipes:explore-feed:${role}:${JSON.stringify(params)}`
}

export const recipeRequests = {
  getExploreFeedSnapshot(key: string): ExploreFeedSnapshot | undefined {
    return getCachedValue<ExploreFeedSnapshot>(key, true)
  },

  saveExploreFeedSnapshot(key: string, snapshot: ExploreFeedSnapshot): ExploreFeedSnapshot {
    return setCachedValue(key, snapshot, EXPLORE_CACHE_TTL_MS, true)
  },

  async listExplore(
    params: RecipeQueryParams,
    role: ViewerRole,
    force = false,
  ): Promise<PaginatedData<CleanRecipeView>> {
    const key = `recipes:explore:${role}:${JSON.stringify(params)}`
    return fetchWithCache(
      key,
      () =>
        role === 'ADMIN'
          ? adminApiService.listRecipes(params)
          : publicApiService.listRecipes(params),
      { ttlMs: EXPLORE_CACHE_TTL_MS, persist: true, force },
    )
  },

  async getDetail(
    id: string,
    role: ViewerRole,
    force = false,
  ): Promise<{
    recipe: CleanRecipeView
    reviewsPayload: RecipeReviewsPayload | null
  }> {
    const recipe = await fetchWithCache(
      `recipes:detail:${role}:${id}`,
      () =>
        role === 'ADMIN'
          ? adminApiService.getRecipe(id)
          : publicApiService.getRecipe(id),
      { ttlMs: 15_000, force },
    )

    // Public role ("Can't see the comment" per navigation flowchart) skips reviews fetch.
    const reviewsPayload =
      role === 'PUBLIC'
        ? null
        : await fetchWithCache(
            `recipes:reviews:${id}`,
            () => publicApiService.getRecipeReviews(id),
            { ttlMs: 15_000, force },
          )

    return { recipe, reviewsPayload }
  },

  async listTaxonomy(
    force = false,
  ): Promise<{ categories: Category[]; tags: Tag[] }> {
    return fetchWithCache(
      'taxonomy:all',
      async () => {
        const [categories, tags] = await Promise.all([
          publicApiService.listCategories(),
          publicApiService.listTags(),
        ])
        return { categories, tags }
      },
      { ttlMs: EXPLORE_CACHE_TTL_MS, persist: true, force },
    )
  },

  async getChefWorkspace(
    chefId: string,
    force = false,
  ): Promise<{
    profile: ChefProfile
    followers: FollowEntry[]
    following: FollowEntry[]
    recipes: PaginatedData<CleanRecipeView>
  }> {
    return fetchWithCache(
      `chefs:profile:${chefId}`,
      async () => {
        const [profile, followers, following, recipes] = await Promise.all([
          publicApiService.getChefProfile(chefId),
          publicApiService.getChefFollowers(chefId),
          publicApiService.getChefFollowing(chefId),
          publicApiService.listRecipes({ authorId: chefId, limit: 12, page: 1 }),
        ])
        return { profile, followers, following, recipes }
      },
      { ttlMs: 20_000, force },
    )
  },

  async toggleFavorite(recipeId: string) {
    const res = await userApiService.toggleFavorite(recipeId)
    invalidateCache('recipes:')
    invalidateCache('account:favorites')
    return res
  },

  async submitReview(
    recipeId: string,
    payload: { rating?: number | null; comment?: string; parentId?: string | null },
  ) {
    const res = await userApiService.upsertReview(recipeId, payload)
    invalidateCache(`recipes:reviews:${recipeId}`)
    invalidateCache('recipes:detail:')
    invalidateCache('recipes:explore:')
    return res
  },

  async deleteOwnReview(recipeId: string, reviewId: string) {
    const res = await userApiService.deleteReview(recipeId, reviewId)
    invalidateCache(`recipes:reviews:${recipeId}`)
    invalidateCache('recipes:detail:')
    invalidateCache('recipes:explore:')
    return res
  },

  async toggleFollowChef(chefId: string) {
    const res = await userApiService.toggleFollowChef(chefId)
    invalidateCache(`chefs:profile:${chefId}`)
    return res
  },

  async reportRecipe(
    recipeId: string,
    payload: { reason: string; violationCategory?: string },
  ) {
    const res = await userApiService.reportRecipe(recipeId, payload)
    invalidateCache('admin:reports')
    return res
  },

  async listMemberRecipes(params: RecipeQueryParams = {}, force = false) {
    return fetchWithCache(
      `member:recipes:${JSON.stringify(params)}`,
      () => memberApiService.listOwnRecipes(params),
      { ttlMs: 15_000, force },
    )
  },

  async createMemberRecipe(payload: CreateRecipePayload) {
    const res = await memberApiService.createRecipe(payload)
    invalidateCache('member:recipes:')
    invalidateCache('recipes:')
    return res
  },

  async updateMemberRecipe(id: string, payload: UpdateRecipePayload) {
    const res = await memberApiService.updateRecipe(id, payload)
    invalidateCache('member:recipes:')
    invalidateCache('recipes:')
    return res
  },

  async deleteMemberRecipe(id: string) {
    const res = await memberApiService.deleteRecipe(id)
    invalidateCache('member:recipes:')
    invalidateCache('recipes:')
    return res
  },
}
