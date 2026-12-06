<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Clock, Layers, Star, Utensils } from 'lucide-vue-next'
import type { Category, CleanRecipeView, CreateRecipePayload, ReviewItem, Tag } from '@/api/types'
import RecipeDetail, { type RecipeDetailReview } from '@/components/ui/recipe/RecipeDetail.vue'
import RecipeFormModal from '@/components/ui/recipe/RecipeFormModal.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { adminRequests } from '@/requests/admin.requests'
import { recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const route = useRoute()
const router = useRouter()
const { role, user } = useAuthSession()
const { notifyClientError, notifyInfo, notifySuccess } = useNotification()

const loading = ref(true)
const recipe = ref<CleanRecipeView | null>(null)
const reviews = ref<ReviewItem[]>([])
const averageRating = ref(0)
const isFollowing = ref(false)
const categories = ref<Category[]>([])
const tags = ref<Tag[]>([])
const relatedRecipes = ref<CleanRecipeView[]>([])
const showEditModal = ref(false)
const savingEdit = ref(false)
const actionPending = ref(false)
let detailRequestGeneration = 0

const recipeId = computed(() => String(route.params.id ?? ''))
const isPublic = computed(() => role.value === 'PUBLIC')
const canFollowAuthor = computed(() =>
  Boolean(role.value !== 'PUBLIC' && recipe.value && user.value?.id !== recipe.value.authorId),
)
const canEditOrDelete = computed(() => {
  if (!recipe.value || !user.value) return false
  if (role.value === 'ADMIN') return true
  return role.value === 'MEMBER' && recipe.value.authorId === user.value.id
})

const mappedReviews = computed<RecipeDetailReview[]>(() =>
  (reviews.value ?? []).map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    reviewerName: r.reviewer?.name ?? r.user?.name ?? 'Community Cook',
    createdAt: r.createdAt,
  })),
)

function formatCompactRating(item: CleanRecipeView): string {
  if (!item.reviewCount || item.reviewCount <= 0) return 'New'
  const numeric = Number(item.averageRating)
  return Number.isFinite(numeric) ? numeric.toFixed(1) : 'New'
}

async function loadDetail(force = false, silent = false) {
  if (!recipeId.value) return
  detailRequestGeneration += 1
  const currentRequestId = detailRequestGeneration
  if (!silent) {
    loading.value = true
  }
  try {
    const [detailResult, taxonomy] = await Promise.all([
      recipeRequests.getDetail(recipeId.value, role.value, force),
      recipeRequests.listTaxonomy().catch(() => null),
    ])
    if (currentRequestId !== detailRequestGeneration) return

    const { recipe: item, reviewsPayload } = detailResult
    recipe.value = item
    if (taxonomy) {
      categories.value = taxonomy.categories
      tags.value = taxonomy.tags
    }

    if (reviewsPayload) {
      reviews.value = Array.isArray(reviewsPayload.items)
        ? reviewsPayload.items
        : Array.isArray(reviewsPayload.reviews)
          ? reviewsPayload.reviews
          : []
      averageRating.value = reviewsPayload.averageRating ?? item.averageRating
    } else {
      reviews.value = []
      averageRating.value = item.averageRating
    }

    const [chefData, catalogResult] = await Promise.all([
      user.value && item.authorId !== user.value.id
        ? recipeRequests.getChefWorkspace(item.authorId, force).catch(() => null)
        : Promise.resolve(null),
      recipeRequests
        .listExplore(
          {
            page: 1,
            limit: 6,
            categoryId: item.categoryId || undefined,
            sort: 'latest',
          },
          role.value,
          force,
        )
        .catch(() => null),
    ])
    if (currentRequestId !== detailRequestGeneration) return

    isFollowing.value = Boolean(
      user.value &&
        chefData?.followers.some((f) => (f.followerId ?? f.id) === user.value?.id),
    )
    relatedRecipes.value = (catalogResult?.items ?? [])
      .filter((candidate) => candidate.id !== item.id)
      .slice(0, 5)
  } catch (error) {
    if (currentRequestId !== detailRequestGeneration) return
    if (!silent) {
      recipe.value = null
      relatedRecipes.value = []
    }
    notifyClientError(extractApiErrorMessage(error, 'Recipe not found or unavailable.'))
  } finally {
    if (!silent && currentRequestId === detailRequestGeneration) {
      loading.value = false
    }
  }
}

watch(
  () => [recipeId.value, role.value],
  () => {
    void loadDetail(true)
  },
)

onMounted(() => {
  void loadDetail()
})

async function handleToggleSave() {
  if (isPublic.value) {
    notifyInfo('Sign in to bookmark recipes.', 'Authentication Required')
    void router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  if (!recipe.value || actionPending.value) return
  actionPending.value = true
  try {
    const res = await recipeRequests.toggleFavorite(recipe.value.id)
    const nextCount =
      typeof res.favoriteCount === 'number'
        ? res.favoriteCount
        : Math.max(0, recipe.value.favoriteCount + (res.favorited ? 1 : -1))
    recipe.value = {
      ...recipe.value,
      isFavorited: res.favorited,
      favoriteCount: nextCount,
    }
    notifySuccess(res.favorited ? 'Saved to Favorites.' : 'Removed from Favorites.')
    await loadDetail(true, true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    actionPending.value = false
  }
}

async function handleToggleFollow() {
  if (isPublic.value) {
    notifyInfo('Sign in to follow chefs.', 'Authentication Required')
    void router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  if (!recipe.value || user.value?.id === recipe.value.authorId || actionPending.value) return
  actionPending.value = true
  try {
    const res = await recipeRequests.toggleFollowChef(recipe.value.authorId)
    isFollowing.value = res.following
    notifySuccess(res.following ? 'Following chef.' : 'Unfollowed chef.')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    actionPending.value = false
  }
}

async function handleSubmitReview(payload: { rating: number; comment: string }) {
  if (!recipe.value || actionPending.value) return
  actionPending.value = true
  try {
    await recipeRequests.submitReview(recipe.value.id, payload)
    notifySuccess('Review posted to database.')
    await loadDetail(true, true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    actionPending.value = false
  }
}

async function handleSubmitReport(reason: string) {
  if (!recipe.value || actionPending.value) return
  actionPending.value = true
  try {
    await recipeRequests.reportRecipe(recipe.value.id, { reason })
    notifySuccess('Moderation report submitted for Admin review.', 'Reported')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    actionPending.value = false
  }
}

async function handleToggleHide() {
  if (!recipe.value || role.value !== 'ADMIN' || actionPending.value) return
  actionPending.value = true
  const nextStatus = recipe.value.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED'
  try {
    const updated = await adminRequests.setRecipeStatus(recipe.value.id, nextStatus)
    recipe.value = { ...recipe.value, status: updated?.status ?? nextStatus }
    notifySuccess(`Recipe status updated to ${recipe.value.status}.`)
    await loadDetail(true, true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    actionPending.value = false
  }
}

async function handleDeleteReview(reviewId: string) {
  if (!recipe.value || role.value !== 'ADMIN' || actionPending.value) return
  actionPending.value = true
  try {
    await adminRequests.deleteReview(reviewId, recipe.value.id)
    notifyInfo('Review deleted by Admin.')
    await loadDetail(true, true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    actionPending.value = false
  }
}

async function handleEditSubmit(payload: CreateRecipePayload) {
  if (!recipe.value || savingEdit.value) return
  savingEdit.value = true
  try {
    const updated =
      role.value === 'ADMIN'
        ? await adminRequests.updateRecipe(recipe.value.id, payload)
        : await recipeRequests.updateMemberRecipe(recipe.value.id, payload)
    if (updated) {
      recipe.value = updated
    }
    showEditModal.value = false
    notifySuccess('Recipe updated successfully.')
    await loadDetail(true, true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    savingEdit.value = false
  }
}

async function handleDeleteRecipe() {
  if (!recipe.value || actionPending.value) return
  actionPending.value = true
  try {
    if (role.value === 'ADMIN') {
      await adminRequests.deleteRecipe(recipe.value.id)
    } else {
      await recipeRequests.deleteMemberRecipe(recipe.value.id)
    }
    notifySuccess('Recipe deleted.')
    void router.replace('/explore')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    actionPending.value = false
  }
}

function sidebarDelayStyle(index: number): Record<string, string> {
  return { '--card-delay': `${140 + Math.min(index, 8) * 55}ms` }
}
</script>

<template>
  <section class="max-w-9xl mx-auto px-4 sm:px-6">
    <div
      v-if="loading"
      role="status"
      aria-busy="true"
      aria-label="Loading recipe details"
      class="mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6 items-start"
    >
      <div class="lg:col-span-3 space-y-6 animate-pulse">
        <div class="space-y-3">
          <div class="h-8 w-2/3 rounded-lg bg-primary/15 dark:bg-muted" />
          <div class="h-4 w-1/3 rounded bg-primary/10 dark:bg-muted" />
        </div>
        <div class="aspect-21/9 w-full rounded-2xl border border-border bg-primary/15 dark:bg-muted" />
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            v-for="n in 4"
            :key="n"
            class="h-14 rounded-full border border-border bg-card"
          />
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div class="md:col-span-1 h-56 rounded-xl border border-border bg-card" />
          <div class="md:col-span-2 h-56 rounded-xl border border-border bg-card" />
        </div>
      </div>

      <div class="lg:col-span-1 rounded-2xl border border-border bg-card overflow-hidden animate-pulse">
        <div class="h-20 bg-primary/20 dark:bg-muted" />
        <div class="p-5 space-y-3">
          <div v-for="n in 3" :key="n" class="h-16 rounded-xl bg-primary/10 dark:bg-muted" />
        </div>
      </div>
    </div>

    <div
      v-else-if="!recipe"
      class="page-reveal mx-auto rounded-xl border border-border bg-card p-8 text-center space-y-3"
    >
      <p class="text-sm font-semibold text-foreground">Recipe unavailable or hidden.</p>
      <button
        type="button"
        @click="router.push('/explore')"
        class="text-xs font-semibold text-primary hover:underline cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
      >
        Back to Explore
      </button>
    </div>

    <div
      v-else
      class="mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6 pb-6 items-start"
    >
      <RecipeDetail
        :key="recipe.id"
        class="lg:col-span-3 min-w-0"
        :recipe="recipe"
        :author-name="recipe.author?.name ?? 'Chef'"
        :category-name="recipe.category?.name ?? 'General'"
        :ingredients="recipe.ingredients"
        :steps="recipe.steps"
        :reviews="mappedReviews"
        :average-rating="averageRating"
        :favorite-count="recipe.favoriteCount"
        :is-saved="recipe.isFavorited"
        :is-following="isFollowing"
        :role="role"
        :show-comments="!isPublic"
        :can-edit-or-delete="canEditOrDelete"
        :can-follow="canFollowAuthor"
        :action-busy="actionPending"
        @toggle-save="handleToggleSave"
        @toggle-follow="handleToggleFollow"
        @toggle-hide="handleToggleHide"
        @edit-recipe="showEditModal = true"
        @delete-recipe="handleDeleteRecipe"
        @open-author="(authorId) => router.push(`/chefs/${authorId}`)"
        @open-auth="(m) => router.push({ path: `/${m}`, query: { redirect: route.fullPath } })"
        @submit-review="handleSubmitReview"
        @delete-review="handleDeleteReview"
        @submit-report="handleSubmitReport"
      />

      <aside class="lg:col-span-1 lg:sticky lg:top-12 space-y-5 min-w-0">
        <!-- Quick Overview Card -->

        <!-- More Recipes Sidebar -->
        <div class="sidebar-reveal rounded-2xl space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Layers class="w-4 h-4 text-primary" />
              <span>More Recipes</span>
            </h2>
            <button
              type="button"
              @click="router.push('/explore')"
              class="text-xs font-medium text-primary hover:underline cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
            >
              View all
            </button>
          </div>

          <div v-if="relatedRecipes.length === 0" class="py-6 text-center text-xs text-muted-foreground">
            Explore more community dishes on the main feed.
          </div>

          <div v-else class="space-y-2.5">
            <button
              v-for="(item, idx) in relatedRecipes"
              :key="item.id"
              :style="sidebarDelayStyle(idx)"
              type="button"
              @click="router.push(`/recipes/${item.id}`)"
              class="sidebar-card-reveal w-full flex items-center gap-3 p-2 rounded-xl border border-transparent bg-background/60 hover:bg-muted/60 hover:border-primary/45 hover:-translate-y-0.5 hover:shadow-xs active:scale-[0.99] text-left transition-all duration-250 ease-out group cursor-pointer"
            >
              <div class="w-20 aspect-16/10 rounded-lg bg-muted overflow-hidden shrink-0 flex items-center justify-center">
                <img
                  v-if="item.imageUrl?.trim()"
                  :src="item.imageUrl.trim()"
                  :alt="item.title"
                  class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <Utensils v-else class="w-4 h-4 text-muted-foreground/60" />
              </div>
              <div class="min-w-0 flex-1 space-y-1">
                <p class="text-xs font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                  {{ item.title }}
                </p>
                <div class="flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span class="inline-flex items-center gap-1">
                    <Clock class="w-3 h-3" />
                    {{ item.cookingTimeMinutes ?? 0 }}m
                  </span>
                  <span>·</span>
                  <span class="inline-flex items-center gap-0.5 text-foreground font-medium">
                    <Star class="w-3 h-3 text-amber-500 fill-amber-500" />
                    {{ formatCompactRating(item) }}
                  </span>
                </div>
              </div>
            </button>
          </div>
        </div>
      </aside>
    </div>

    <RecipeFormModal
      :visible="showEditModal"
      :categories="categories"
      :tags="tags"
      :initial-recipe="recipe"
      :submitting="savingEdit"
      @close="showEditModal = false"
      @submit="handleEditSubmit"
    />
  </section>
</template>

<style scoped>
.page-reveal {
  animation: pageRiseIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.sidebar-reveal {
  animation: pageRiseIn 0.52s cubic-bezier(0.22, 1, 0.36, 1) 100ms both;
}

.sidebar-card-reveal {
  animation: pageRiseIn 0.48s cubic-bezier(0.22, 1, 0.36, 1) var(--card-delay, 140ms) both;
}

@keyframes pageRiseIn {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .page-reveal,
  .sidebar-reveal,
  .sidebar-card-reveal {
    animation: none;
    opacity: 1;
    transform: none;
  }
}
</style>
