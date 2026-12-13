<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Clock, Layers, Loader2, RotateCcw, Star, Utensils } from 'lucide-vue-next'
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
const reviewCount = ref(0)
const commentCount = ref(0)
const isFollowing = ref(false)
const categories = ref<Category[]>([])
const tags = ref<Tag[]>([])
const RELATED_PAGE_SIZE = 12
const RELATED_LOAD_MORE_SKELETON_COUNT = 2
const RELATED_PREFETCH_OFFSET_PX = 140

const relatedRecipes = ref<CleanRecipeView[]>([])
const relatedPage = ref(1)
const relatedHasMore = ref(false)
const loadingRelated = ref(false)
const loadingMoreRelated = ref(false)
const loadRelatedError = ref(false)
const loadMoreRelatedError = ref(false)
const loadedRelatedKey = ref('')
const failedRelatedImages = ref<Record<string, boolean>>({})
const relatedScrollRef = ref<HTMLElement | null>(null)
const relatedSentinelRef = ref<HTMLElement | null>(null)
const showEditModal = ref(false)
const savingEdit = ref(false)
const actionPending = ref(false)
let detailRequestGeneration = 0
let relatedRequestGeneration = 0
let relatedObserver: IntersectionObserver | null = null
let isUnmounted = false;

const styleOfTheDestail = computed(() => {
  if (role.value === 'PUBLIC') {
    return 'lg:col-span-4'
  }
  return 'lg:col-span-3'
})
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

function mapReviewNode(r: ReviewItem): RecipeDetailReview {
  return {
    id: r.id,
    userId: r.userId ?? r.reviewer?.id ?? r.user?.id,
    parentId: r.parentId ?? null,
    rating: typeof r.rating === 'number' ? r.rating : null,
    comment: r.comment,
    reviewerName: r.reviewer?.name ?? r.user?.name ?? 'Community Cook',
    reviewerAvatar: r.reviewer?.avatarUrl ?? r.user?.avatarUrl ?? null,
    createdAt: r.createdAt,
    replies: (r.replies ?? []).map(mapReviewNode),
  }
}

function countTreeNodes(items: RecipeDetailReview[]): number {
  let total = 0
  for (const item of items) {
    total += 1
    if (item.replies?.length) {
      total += countTreeNodes(item.replies)
    }
  }
  return total
}

const mappedReviews = computed<RecipeDetailReview[]>(() => {
  const raw = reviews.value ?? []
  const hasPreNestedReplies = raw.some((item) => (item.replies?.length ?? 0) > 0)
  if (hasPreNestedReplies || !raw.some((item) => item.parentId)) {
    return raw.map(mapReviewNode)
  }

  // Fallback for flat parentId arrays without pre-nested replies
  const nodeMap = new Map<string, RecipeDetailReview>()
  for (const item of raw) {
    nodeMap.set(item.id, { ...mapReviewNode(item), replies: [] })
  }
  const roots: RecipeDetailReview[] = []
  for (const item of raw) {
    const node = nodeMap.get(item.id)!
    if (node.parentId && node.parentId !== node.id && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId)!.replies!.push(node)
    } else {
      roots.push(node)
    }
  }
  return roots
})

function formatCompactRating(item: CleanRecipeView): string {
  if (!item.reviewCount || item.reviewCount <= 0) return 'New'
  const numeric = Number(item.averageRating)
  return Number.isFinite(numeric) ? numeric.toFixed(1) : 'New'
}

function mergeUniqueRecipes(
  existing: CleanRecipeView[],
  incoming: CleanRecipeView[],
): CleanRecipeView[] {
  const seen = new Set(existing.map((item) => item.id))
  const merged = [...existing]
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id)
      merged.push(item)
    }
  }
  return merged
}

function markRelatedImageFailed(id: string) {
  failedRelatedImages.value = { ...failedRelatedImages.value, [id]: true }
}

function resetRelatedState() {
  relatedRequestGeneration += 1
  relatedRecipes.value = []
  relatedPage.value = 1
  relatedHasMore.value = false
  loadingRelated.value = false
  loadingMoreRelated.value = false
  loadRelatedError.value = false
  loadMoreRelatedError.value = false
  failedRelatedImages.value = {}
  if (relatedScrollRef.value) {
    relatedScrollRef.value.scrollTop = 0
  }
}

async function fetchInitialRelatedRecipes(
  currentRecipeId: string,
  viewerRole: typeof role.value,
  force: boolean,
) {
  const targetKey = `${currentRecipeId}:${viewerRole}`
  const requestGen = ++relatedRequestGeneration
  loadingRelated.value = true
  loadRelatedError.value = false
  loadMoreRelatedError.value = false

  try {
    const catalogResult = await recipeRequests.listExplore(
      {
        page: 1,
        limit: RELATED_PAGE_SIZE,
        sort: 'latest',
      },
      viewerRole,
      force,
    )
    if (
      isUnmounted ||
      requestGen !== relatedRequestGeneration ||
      `${recipeId.value}:${role.value}` !== targetKey
    ) {
      return
    }
    const incoming = catalogResult.items.filter((candidate) => candidate.id !== currentRecipeId)
    relatedRecipes.value = mergeUniqueRecipes([], incoming)
    relatedPage.value = 1
    relatedHasMore.value = Boolean(catalogResult.meta?.hasNext)
    loadedRelatedKey.value = targetKey
  } catch {
    if (
      isUnmounted ||
      requestGen !== relatedRequestGeneration ||
      `${recipeId.value}:${role.value}` !== targetKey
    ) {
      return
    }
    relatedRecipes.value = []
    relatedHasMore.value = false
    loadRelatedError.value = true
  } finally {
    if (requestGen === relatedRequestGeneration) {
      loadingRelated.value = false
    }
  }
}

async function loadNextRelatedPage() {
  if (
    loading.value ||
    loadingRelated.value ||
    loadingMoreRelated.value ||
    !relatedHasMore.value ||
    !recipe.value
  ) {
    return
  }

  const currentId = recipeId.value
  const viewerRole = role.value
  const targetKey = `${currentId}:${viewerRole}`
  const requestGen = relatedRequestGeneration
  const nextPage = relatedPage.value + 1

  loadingMoreRelated.value = true
  loadMoreRelatedError.value = false

  try {
    const result = await recipeRequests.listExplore(
      {
        page: nextPage,
        limit: RELATED_PAGE_SIZE,
        sort: 'latest',
      },
      viewerRole,
    )
    if (
      isUnmounted ||
      requestGen !== relatedRequestGeneration ||
      `${recipeId.value}:${role.value}` !== targetKey
    ) {
      return
    }
    const incoming = result.items.filter((candidate) => candidate.id !== currentId)
    relatedRecipes.value = mergeUniqueRecipes(relatedRecipes.value, incoming)
    relatedPage.value = nextPage
    relatedHasMore.value = Boolean(result.meta?.hasNext)
    if (relatedHasMore.value) {
      await nextTick()
      maybePrefetchRelatedIfSentinelVisible()
    }
  } catch {
    if (
      isUnmounted ||
      requestGen !== relatedRequestGeneration ||
      `${recipeId.value}:${role.value}` !== targetKey
    ) {
      return
    }
    loadMoreRelatedError.value = true
  } finally {
    if (requestGen === relatedRequestGeneration) {
      loadingMoreRelated.value = false
    }
  }
}

function retryInitialRelated() {
  if (!recipeId.value) return
  void fetchInitialRelatedRecipes(recipeId.value, role.value, true).then(() => {
    void nextTick().then(() => {
      setupRelatedSentinelObserver()
      maybePrefetchRelatedIfSentinelVisible()
    })
  })
}

function teardownRelatedObserver() {
  if (relatedObserver) {
    relatedObserver.disconnect()
    relatedObserver = null
  }
}

function maybePrefetchRelatedIfSentinelVisible() {
  if (
    loading.value ||
    loadingRelated.value ||
    loadingMoreRelated.value ||
    loadMoreRelatedError.value ||
    !relatedHasMore.value
  ) {
    return
  }
  const container = relatedScrollRef.value
  const sentinel = relatedSentinelRef.value
  if (!container || !sentinel || container.clientHeight <= 0) return

  const containerRect = container.getBoundingClientRect()
  const sentinelRect = sentinel.getBoundingClientRect()
  if (sentinelRect.top <= containerRect.bottom + RELATED_PREFETCH_OFFSET_PX) {
    void loadNextRelatedPage()
  }
}

function handleRelatedScroll() {
  if (
    loading.value ||
    loadingRelated.value ||
    loadingMoreRelated.value ||
    loadMoreRelatedError.value ||
    !relatedHasMore.value
  ) {
    return
  }
  const container = relatedScrollRef.value
  if (!container || container.clientHeight <= 0) return

  const distanceFromBottom =
    container.scrollHeight - (container.scrollTop + container.clientHeight)
  if (distanceFromBottom <= RELATED_PREFETCH_OFFSET_PX) {
    void loadNextRelatedPage()
  }
}

function setupRelatedSentinelObserver() {
  teardownRelatedObserver()
  if (
    typeof IntersectionObserver === 'undefined' ||
    !relatedHasMore.value ||
    !relatedSentinelRef.value ||
    !relatedScrollRef.value
  ) {
    return
  }
  relatedObserver = new IntersectionObserver(
    (entries) => {
      if (
        entries.some((entry) => entry.isIntersecting) &&
        !loadingMoreRelated.value &&
        !loadMoreRelatedError.value &&
        relatedHasMore.value
      ) {
        void loadNextRelatedPage()
      }
    },
    {
      root: relatedScrollRef.value,
      rootMargin: `0px 0px ${RELATED_PREFETCH_OFFSET_PX}px 0px`,
      threshold: 0.01,
    },
  )
  relatedObserver.observe(relatedSentinelRef.value)
}

async function loadDetail(force = false, silent = false) {
  if (!recipeId.value) return
  const currentRecipeId = recipeId.value
  const currentRole = role.value
  const targetRelatedKey = `${currentRecipeId}:${currentRole}`
  const shouldLoadRelated = !silent || loadedRelatedKey.value !== targetRelatedKey

  detailRequestGeneration += 1
  const currentRequestId = detailRequestGeneration
  if (!silent) {
    loading.value = true
  }
  if (shouldLoadRelated) {
    resetRelatedState()
  }
  try {
    const [detailResult, taxonomy] = await Promise.all([
      recipeRequests.getDetail(currentRecipeId, currentRole, force),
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
      reviewCount.value = reviewsPayload.reviewCount ?? item.reviewCount
      commentCount.value =
        reviewsPayload.commentCount ?? countTreeNodes(mappedReviews.value)
    } else {
      reviews.value = []
      averageRating.value = item.averageRating
      reviewCount.value = item.reviewCount
      commentCount.value = 0
    }

    const [chefData] = await Promise.all([
      user.value && item.authorId !== user.value.id
        ? recipeRequests.getChefWorkspace(item.authorId, force).catch(() => null)
        : Promise.resolve(null),
      shouldLoadRelated
        ? fetchInitialRelatedRecipes(item.id, currentRole, force)
        : Promise.resolve(),
    ])
    if (currentRequestId !== detailRequestGeneration) return

    isFollowing.value = Boolean(
      user.value &&
        chefData?.followers.some((f) => (f.followerId ?? f.id) === user.value?.id),
    )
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

watch(
  [relatedSentinelRef, relatedScrollRef, relatedHasMore, loading],
  () => {
    setupRelatedSentinelObserver()
    maybePrefetchRelatedIfSentinelVisible()
  },
  { flush: 'post' },
)

onMounted(() => {
  void loadDetail()
})

onBeforeUnmount(() => {
  isUnmounted = true
  teardownRelatedObserver()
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

async function handleSubmitReview(payload: {
  rating: number | null
  comment: string
  parentId?: string | null
}) {
  if (!recipe.value || actionPending.value) return
  actionPending.value = true
  try {
    await recipeRequests.submitReview(recipe.value.id, {
      rating: payload.parentId ? null : payload.rating,
      comment: payload.comment,
      parentId: payload.parentId ?? null,
    })
    notifySuccess(payload.parentId ? 'Reply posted.' : 'Comment posted to database.')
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
  if (!recipe.value || isPublic.value || actionPending.value) return
  actionPending.value = true
  try {
    if (role.value === 'ADMIN') {
      await adminRequests.deleteReview(reviewId, recipe.value.id)
      notifyInfo('Comment deleted by Admin.')
    } else {
      await recipeRequests.deleteOwnReview(recipe.value.id, reviewId)
      notifySuccess('Comment deleted.')
    }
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

function cardStaggerStyle(index: number): Record<string, string> {
  const step = Math.min(index % RELATED_PAGE_SIZE, 9)
  return { '--card-enter-delay': `${step * 35}ms` }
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
      :class="['mx-auto grid gap-6 items-start', styleOfTheDestail]"
    >
      <RecipeDetail
        :key="recipe.id"
        class="lg:col-span-3 min-w-0"
        :recipe="recipe"
        :author-name="recipe.author?.name ?? 'Chef'"
        :author-avatar="recipe.author?.avatarUrl ?? null"
        :category-name="recipe.category?.name ?? 'General'"
        :ingredients="recipe.ingredients"
        :steps="recipe.steps"
        :reviews="mappedReviews"
        :average-rating="averageRating"
        :review-count="reviewCount"
        :comment-count="commentCount"
        :current-user-id="user?.id ?? null"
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

      <aside v-if="!isPublic"  class="lg:col-span-1 lg:sticky lg:top-12 space-y-5 min-w-0">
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

          <div
            v-if="loadingRelated && relatedRecipes.length === 0"
            role="status"
            aria-busy="true"
            aria-label="Loading more recipes"
            class="space-y-2.5"
          >
            <div
              v-for="n in 4"
              :key="`init-skel-${n}`"
              class="flex items-center gap-3 p-2 rounded-xl border border-border/60 bg-card/70 animate-pulse"
            >
              <div class="w-20 aspect-16/10 rounded-lg bg-muted shrink-0" />
              <div class="flex-1 min-w-0 space-y-1.5">
                <div class="h-3 w-4/5 rounded bg-muted" />
                <div class="h-2.5 w-3/5 rounded bg-muted/80" />
                <div class="h-2.5 w-1/2 rounded bg-muted/70" />
              </div>
            </div>
          </div>

          <div
            v-else-if="loadRelatedError && relatedRecipes.length === 0"
            class="rounded-xl border border-border bg-card p-5 text-center space-y-2.5"
          >
            <p class="text-xs text-muted-foreground">Could not load more recipes.</p>
            <button
              type="button"
              @click="retryInitialRelated"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-background hover:bg-muted text-foreground text-xs font-medium cursor-pointer transition-colors"
            >
              <RotateCcw class="w-3 h-3 text-primary" />
              <span>Retry</span>
            </button>
          </div>

          <div
            v-else-if="relatedRecipes.length === 0"
            class="rounded-xl border border-border bg-card/60 py-6 px-4 text-center space-y-2"
          >
            <p class="text-xs text-muted-foreground">
              Explore more community dishes on the main feed.
            </p>
            <button
              type="button"
              @click="router.push('/explore')"
              class="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Browse Explore
            </button>
          </div>

          <div
            v-else
            ref="relatedScrollRef"
            @scroll="handleRelatedScroll"
            class="overflow-y-auto thin-scrollbar max-h-[calc(100vh-12rem)] px-1 pt-1 pb-2 space-y-2.5"
          >
            <TransitionGroup name="recipe-grid" tag="div" appear class="space-y-2.5">
              <button
                v-for="(item, idx) in relatedRecipes"
                :key="item.id"
                :style="cardStaggerStyle(idx)"
                type="button"
                @click="router.push(`/recipes/${item.id}`)"
                class="w-full flex items-center gap-3 p-2 rounded-xl border border-transparent bg-background/60 hover:bg-primary hover:border-primary hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary text-left transition-all duration-200 ease-out group cursor-pointer motion-reduce:transform-none"
              >
                <div class="w-20 aspect-16/10 rounded-lg bg-muted overflow-hidden shrink-0 flex items-center justify-center ring-1 ring-border/50 group-hover:ring-primary-foreground/30 transition-all">
                  <img
                    v-if="item.imageUrl?.trim() && !failedRelatedImages[item.id]"
                    :src="item.imageUrl.trim()"
                    :alt="item.title"
                    @error="markRelatedImageFailed(item.id)"
                    class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <Utensils
                    v-else
                    class="w-4 h-4 text-muted-foreground/60 group-hover:text-primary-foreground/80 transition-colors"
                  />
                </div>
                <div class="min-w-0 flex-1 space-y-1">
                  <p class="text-xs font-semibold text-foreground group-hover:text-primary-foreground transition-colors line-clamp-1">
                    {{ item.title?.trim() || 'Untitled Recipe' }}
                  </p>
                  <p
                    v-if="item.category?.name || item.author?.name"
                    class="text-[11px] text-muted-foreground group-hover:text-primary-foreground/80 transition-colors line-clamp-1"
                  >
                    {{ item.category?.name ?? 'Recipe'
                    }}<template v-if="item.author?.name"> · {{ item.author.name }}</template>
                  </p>
                  <div class="flex items-center gap-2 text-[11px] text-muted-foreground group-hover:text-primary-foreground/85 transition-colors">
                    <span class="inline-flex items-center gap-1">
                      <Clock class="w-3 h-3" />
                      {{ item.cookingTimeMinutes ?? 0 }}m
                    </span>
                    <span>·</span>
                    <span class="inline-flex items-center gap-0.5 text-foreground group-hover:text-primary-foreground font-medium transition-colors">
                      <Star class="w-3 h-3 text-amber-500 fill-amber-500 group-hover:text-amber-300 group-hover:fill-amber-300 transition-colors" />
                      {{ formatCompactRating(item) }}
                    </span>
                  </div>
                </div>
              </button>
            </TransitionGroup>

            <div
              v-if="loadingMoreRelated"
              role="status"
              aria-busy="true"
              aria-label="Loading more recipes"
              class="space-y-2.5 pt-1"
            >
              <div
                v-for="n in RELATED_LOAD_MORE_SKELETON_COUNT"
                :key="`related-skel-${n}`"
                class="flex items-center gap-3 p-2 rounded-xl border border-border/60 bg-card/70 animate-pulse"
              >
                <div class="w-20 aspect-16/10 rounded-lg bg-muted shrink-0" />
                <div class="flex-1 min-w-0 space-y-1.5">
                  <div class="h-3 w-4/5 rounded bg-muted" />
                  <div class="h-2.5 w-3/5 rounded bg-muted/80" />
                  <div class="h-2.5 w-1/2 rounded bg-muted/70" />
                </div>
              </div>
              <div class="flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium text-muted-foreground">
                <Loader2 class="w-3.5 h-3.5 animate-spin text-primary" />
                <span>Loading more recipes...</span>
              </div>
            </div>

            <div v-else-if="loadMoreRelatedError" class="flex justify-center pt-1">
              <button
                type="button"
                @click="loadNextRelatedPage"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-card hover:bg-muted text-foreground text-[11px] font-medium cursor-pointer transition-colors"
              >
                <RotateCcw class="w-3 h-3 text-primary" />
                <span>Retry loading more</span>
              </button>
            </div>

            <div
              v-else-if="relatedHasMore"
              ref="relatedSentinelRef"
              class="flex justify-center pt-1"
            >
              <button
                type="button"
                @click="loadNextRelatedPage"
                class="text-[11px] font-medium text-muted-foreground hover:text-primary px-3 py-1 rounded-full hover:bg-muted/70 cursor-pointer transition-colors"
              >
                Load more recipes
              </button>
            </div>

            <div v-else class="py-2 text-center text-[11px] text-muted-foreground">
              New recipes are coming soon!
            </div>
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

.recipe-grid-enter-active {
  transition:
    opacity 360ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: var(--card-enter-delay, 0ms);
}

.recipe-grid-leave-active {
  transition:
    opacity 180ms ease-in,
    transform 180ms ease-in;
}

.recipe-grid-enter-from {
  opacity: 0;
  transform: translateY(12px) scale(0.98);
}

.recipe-grid-leave-to {
  opacity: 0;
  transform: scale(0.98);
}

.recipe-grid-move {
  transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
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
  .recipe-grid-enter-active,
  .recipe-grid-leave-active,
  .recipe-grid-move {
    animation: none;
    transition: none;
    opacity: 1;
    transform: none;
  }
}
</style>
