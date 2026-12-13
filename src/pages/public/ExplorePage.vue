<script setup lang="ts">
import {
  computed,
  inject,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
  type Ref,
} from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Loader2, Menu, RotateCcw, X } from 'lucide-vue-next'
import heroBg from '@/assets/bg.jpg'
import type {
  Category,
  CleanRecipeView,
  Difficulty,
  PaginationMeta,
  RecipeQueryParams,
  RecipeSortOption,
  RecipeStatus,
  Tag,
} from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import RecipeCard from '@/components/ui/card/RecipeCard.vue'
import RecipeCardSkeleton from '@/components/ui/card/RecipeCardSkeleton.vue'
import HeroBanner from '@/components/ui/hero/HeroBanner.vue'
import AppFooter from '@/components/ui/navigation/AppFooter.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { buildExploreFeedCacheKey, recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const PAGE_SIZE = 12
const LOAD_MORE_SKELETON_COUNT = 3
const PREFETCH_OFFSET_PX = 320

const route = useRoute()
const router = useRouter()
const { role } = useAuthSession()
const { notifyClientError } = useNotification()

const loadingInitial = ref(true)
const hasLoadedOnce = ref(false)
const initialError = ref<string | null>(null)
const loadingMore = ref(false)
const loadMoreError = ref<string | null>(null)
const showFilterDrawer = ref(false)
const pageRootRef = ref<HTMLElement | null>(null)
const injectedScrollContainer = inject<Ref<HTMLElement | null> | null>('shellScrollContainer', null)
const gridSectionRef = ref<HTMLElement | null>(null)
const sentinelRef = ref<HTMLElement | null>(null)
const recipes = ref<CleanRecipeView[]>([])
const categories = ref<Category[]>([])
const tags = ref<Tag[]>([])
const loadedPage = ref(1)
const meta = ref<PaginationMeta>({
  totalItems: 0,
  page: 1,
  limit: PAGE_SIZE,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
})

let requestGeneration = 0
let sentinelObserver: IntersectionObserver | null = null
let scrollSaveTimer: ReturnType<typeof setTimeout> | null = null

const filters = reactive<{
  q: string
  categoryId: string
  tagId: string
  difficulty: '' | Difficulty
  sort: RecipeSortOption
  status: '' | RecipeStatus
}>({
  q: typeof route.query.q === 'string' ? route.query.q : '',
  categoryId: '',
  tagId: '',
  difficulty: '',
  sort: 'latest',
  status: '',
})

const hasMore = computed(() => meta.value.hasNext && recipes.value.length > 0)

function buildFilterParams(): Omit<RecipeQueryParams, 'page' | 'limit'> {
  return {
    q: filters.q.trim() || undefined,
    categoryId: filters.categoryId || undefined,
    tagId: filters.tagId || undefined,
    difficulty: filters.difficulty || undefined,
    sort: filters.sort,
    status: role.value === 'ADMIN' && filters.status ? filters.status : undefined,
  }
}

function getCurrentFeedCacheKey(): string {
  return buildExploreFeedCacheKey(role.value, buildFilterParams())
}

function mergeUniqueRecipes(
  existing: CleanRecipeView[],
  incoming: CleanRecipeView[],
): CleanRecipeView[] {
  const seen = new Set(existing.map((item) => item.id))
  const next = [...existing]
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id)
      next.push(item)
    }
  }
  return next
}

function getScrollContainerElement(): HTMLElement | null {
  return (
    injectedScrollContainer?.value ??
    (pageRootRef.value?.closest('.thin-scrollbar') as HTMLElement | null) ??
    null
  )
}

function persistFeedSnapshot(): void {
  if (recipes.value.length === 0) return
  recipeRequests.saveExploreFeedSnapshot(getCurrentFeedCacheKey(), {
    items: recipes.value,
    meta: meta.value,
    lastLoadedPage: loadedPage.value,
    scrollTop: getScrollContainerElement()?.scrollTop ?? 0,
  })
}

function schedulePersistScrollPosition(): void {
  if (scrollSaveTimer) clearTimeout(scrollSaveTimer)
  scrollSaveTimer = setTimeout(() => {
    persistFeedSnapshot()
  }, 250)
}

function setupSentinelObserver(): void {
  sentinelObserver?.disconnect()
  sentinelObserver = null
  const scrollRoot = getScrollContainerElement()
  if (typeof IntersectionObserver === 'undefined' || !sentinelRef.value || !scrollRoot) {
    return
  }
  sentinelObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !loadMoreError.value) {
        void loadNextPage()
      }
    },
    {
      root: scrollRoot,
      rootMargin: `${PREFETCH_OFFSET_PX}px 0px`,
      threshold: 0,
    },
  )
  sentinelObserver.observe(sentinelRef.value)
}

function maybePrefetchNextIfSentinelVisible(): void {
  const root = getScrollContainerElement()
  const sentinel = sentinelRef.value
  if (!root || !sentinel || root.clientHeight === 0 || !hasMore.value || loadMoreError.value) {
    return
  }
  const rootRect = root.getBoundingClientRect()
  const sentinelRect = sentinel.getBoundingClientRect()
  if (sentinelRect.top <= rootRect.bottom + PREFETCH_OFFSET_PX) {
    void loadNextPage()
  }
}

async function loadInitialFeed(force = false): Promise<void> {
  requestGeneration += 1
  const currentRequestId = requestGeneration
  loadingMore.value = false
  loadMoreError.value = null
  initialError.value = null

  const feedCacheKey = getCurrentFeedCacheKey()
  const cachedSnapshot = !force ? recipeRequests.getExploreFeedSnapshot(feedCacheKey) : undefined

  if (cachedSnapshot && cachedSnapshot.items.length > 0) {
    recipes.value = cachedSnapshot.items
    meta.value = cachedSnapshot.meta
    loadedPage.value = cachedSnapshot.lastLoadedPage
    hasLoadedOnce.value = true
    loadingInitial.value = false

    try {
      const tax = await recipeRequests.listTaxonomy(false)
      if (currentRequestId !== requestGeneration) return
      categories.value = tax.categories
      tags.value = tax.tags
    } catch {
      // Keep cached cards visible even if taxonomy refresh fails.
    }

    await nextTick()
    const scrollEl = getScrollContainerElement()
    if (scrollEl) {
      scrollEl.scrollTop = cachedSnapshot.scrollTop
    }
    setupSentinelObserver()
    maybePrefetchNextIfSentinelVisible()
    return
  }

  // Clear previous filter/role results so skeletons render cleanly instead of stale cards.
  recipes.value = []
  loadedPage.value = 1
  meta.value = {
    totalItems: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 1,
    hasPrev: false,
    hasNext: false,
  }
  const scrollEl = getScrollContainerElement()
  if (scrollEl) {
    scrollEl.scrollTop = 0
  }

  loadingInitial.value = true
  try {
    const [taxResult, catalog] = await Promise.all([
      recipeRequests.listTaxonomy(force).catch(() => null),
      recipeRequests.listExplore(
        {
          ...buildFilterParams(),
          page: 1,
          limit: PAGE_SIZE,
        },
        role.value,
        force,
      ),
    ])

    if (currentRequestId !== requestGeneration) return

    if (taxResult) {
      categories.value = taxResult.categories
      tags.value = taxResult.tags
    }
    recipes.value = catalog.items
    meta.value = catalog.meta
    loadedPage.value = 1
    initialError.value = null
    hasLoadedOnce.value = true
    loadingInitial.value = false

    persistFeedSnapshot()

    await nextTick()
    setupSentinelObserver()
    maybePrefetchNextIfSentinelVisible()
  } catch (error) {
    if (currentRequestId !== requestGeneration) return
    const message = extractApiErrorMessage(error, 'Failed to load recipes.')
    initialError.value = message
    hasLoadedOnce.value = true
    loadingInitial.value = false
    notifyClientError(message)
  } finally {
    if (currentRequestId === requestGeneration) {
      loadingInitial.value = false
    }
  }
}

async function loadNextPage(): Promise<void> {
  if (loadingInitial.value || loadingMore.value || !hasMore.value) return

  const currentRequestId = requestGeneration
  const nextPage = loadedPage.value + 1
  const targetCacheKey = getCurrentFeedCacheKey()

  loadingMore.value = true
  loadMoreError.value = null
  try {
    const catalog = await recipeRequests.listExplore(
      {
        ...buildFilterParams(),
        page: nextPage,
        limit: PAGE_SIZE,
      },
      role.value,
      false,
    )

    if (currentRequestId !== requestGeneration || targetCacheKey !== getCurrentFeedCacheKey()) {
      return
    }

    const merged = mergeUniqueRecipes(recipes.value, catalog.items)
    const receivedNewCards = merged.length > recipes.value.length
    recipes.value = merged
    loadedPage.value = nextPage
    meta.value = receivedNewCards ? catalog.meta : { ...catalog.meta, hasNext: false }

    persistFeedSnapshot()

    await nextTick()
    maybePrefetchNextIfSentinelVisible()
  } catch (error) {
    if (currentRequestId !== requestGeneration) return
    loadMoreError.value = extractApiErrorMessage(error, 'Failed to load more recipes.')
  } finally {
    if (currentRequestId === requestGeneration) {
      loadingMore.value = false
    }
  }
}

function handleFeedScroll(): void {
  const el = getScrollContainerElement()
  if (!el) return

  schedulePersistScrollPosition()

  if (
    el.scrollHeight > el.clientHeight &&
    el.scrollTop + el.clientHeight >= el.scrollHeight - PREFETCH_OFFSET_PX &&
    !loadMoreError.value
  ) {
    void loadNextPage()
  }
}

let attachedScrollEl: HTMLElement | null = null

function syncScrollListener(): void {
  const nextEl = getScrollContainerElement()
  if (attachedScrollEl === nextEl) return
  if (attachedScrollEl) {
    attachedScrollEl.removeEventListener('scroll', handleFeedScroll)
  }
  attachedScrollEl = nextEl
  if (attachedScrollEl) {
    attachedScrollEl.addEventListener('scroll', handleFeedScroll, { passive: true })
  }
}

watch(
  () => route.query.q,
  (q) => {
    const nextQ = typeof q === 'string' ? q : ''
    if (nextQ === filters.q) return
    filters.q = nextQ
    void loadInitialFeed()
  },
)

watch(
  () => [filters.categoryId, filters.tagId, filters.difficulty, filters.sort, filters.status],
  () => {
    void loadInitialFeed()
  },
)

watch(
  () => role.value,
  () => {
    void loadInitialFeed(true)
  },
)

watch(
  () => injectedScrollContainer?.value,
  () => {
    syncScrollListener()
    setupSentinelObserver()
  },
)

onMounted(() => {
  syncScrollListener()
  void loadInitialFeed()
})

onBeforeUnmount(() => {
  if (attachedScrollEl) {
    attachedScrollEl.removeEventListener('scroll', handleFeedScroll)
    attachedScrollEl = null
  }
  sentinelObserver?.disconnect()
  sentinelObserver = null
  if (scrollSaveTimer) {
    clearTimeout(scrollSaveTimer)
    scrollSaveTimer = null
  }
  persistFeedSnapshot()
})

function resetFilters() {
  filters.q = ''
  filters.categoryId = ''
  filters.tagId = ''
  filters.difficulty = ''
  filters.sort = 'latest'
  filters.status = ''
  if (route.query.q) {
    void router.replace({ path: '/explore', query: {} })
  }
}

function handleHeroCta() {
  if (role.value === 'PUBLIC') {
    void router.push('/register')
  } else if (role.value === 'MEMBER') {
    void router.push('/member/recipes')
  } else if (role.value === 'ADMIN') {
    void router.push('/admin/recipes')
  } else {
    void router.push('/saved')
  }
}

const heroCtaLabel = computed(() => {
  if (role.value === 'PUBLIC') return 'Get Started'
  if (role.value === 'MEMBER') return 'Open Recipe Studio'
  if (role.value === 'ADMIN') return 'Open Moderation Table'
  return 'View Saved Recipes'
})

const hasActiveFilters = computed(() =>
  Boolean(
    filters.q.trim() ||
    filters.categoryId ||
    filters.tagId ||
    filters.difficulty ||
    filters.status ||
    filters.sort !== 'latest',
  ),
)

const hasDrawerFilters = computed(() =>
  Boolean(filters.tagId || filters.difficulty || filters.status || filters.sort !== 'latest'),
)

function cardStaggerStyle(index: number): Record<string, string> {
  return { '--card-enter-delay': `${Math.min(index % PAGE_SIZE, 8) * 45}ms` }
}

function formatRecipeRating(recipe: CleanRecipeView): string {
  if (!recipe.reviewCount || recipe.reviewCount <= 0) return 'New'
  const numeric = Number(recipe.averageRating)
  return Number.isFinite(numeric) ? numeric.toFixed(1) : 'New'
}
</script>

<template>
  <div ref="pageRootRef" class="flex flex-col flex-1">
    <div class="sticky top-0 z-20 bg-background">
      <!-- Category Strip -->
      <section
        v-if="role !== 'PUBLIC'"
        class="border-b border-border bg-card px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors duration-200"
      >
        <div class="flex flex-wrap items-center gap-2">
          <AppButton
            size="sm"
            :active="filters.categoryId === ''"
            class="transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
            @click="filters.categoryId = ''"
          >
            All Categories
          </AppButton>
          <AppButton
            v-for="cat in categories"
            :key="cat.id"
            size="sm"
            :active="filters.categoryId === cat.id"
            class="transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
            @click="filters.categoryId = cat.id"
          >
            {{ cat.name }}
          </AppButton>
        </div>

        <button
          type="button"
          aria-label="Toggle filters menu"
          :aria-expanded="showFilterDrawer"
          @click="showFilterDrawer = !showFilterDrawer"
          :class="
            showFilterDrawer
              ? 'bg-primary text-primary-foreground border-primary shadow-xs'
              : 'bg-background text-foreground border-border hover:bg-muted hover:border-primary/50'
          "
          class="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium shrink-0 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
        >
          <X v-if="showFilterDrawer" class="w-4 h-4" />
          <Menu v-else class="w-4 h-4" />
          <span class="hidden sm:inline">Filters</span>
          <span
            v-if="hasDrawerFilters && !showFilterDrawer"
            class="w-2 h-2 rounded-full bg-primary"
            aria-hidden="true"
          />
        </button>
      </section>

      <!-- Collapsible Tag Strip + Difficulty, Sort & Status Filter Bar -->
      <Transition name="filter-drawer">
        <div v-if="role !== 'PUBLIC' && showFilterDrawer" class="overflow-hidden">
          <!-- Tag Strip -->
          <section
            v-if="tags.length"
            class="border-b border-border bg-muted/20 px-4 sm:px-6 py-2.5 flex flex-wrap items-center gap-1.5"
          >
            <span class="text-[11px] font-semibold text-muted-foreground mr-1">Tags:</span>
            <button
              type="button"
              @click="filters.tagId = ''"
              :class="
                filters.tagId === ''
                  ? 'bg-primary text-primary-foreground border-primary shadow-xs scale-105'
                  : 'bg-card text-foreground border-border hover:bg-muted hover:border-primary/40'
              "
              class="px-2.5 py-0.5 text-[11px] rounded-full border cursor-pointer transition-all duration-200 active:scale-95"
            >
              All
            </button>
            <button
              v-for="tag in tags"
              :key="tag.id"
              type="button"
              @click="filters.tagId = tag.id"
              :class="
                filters.tagId === tag.id
                  ? 'bg-primary text-primary-foreground border-primary shadow-xs scale-105'
                  : 'bg-card text-foreground border-border hover:bg-muted hover:border-primary/40'
              "
              class="px-2.5 py-0.5 text-[11px] rounded-full border cursor-pointer transition-all duration-200 active:scale-95"
            >
              #{{ tag.name }}
            </button>
          </section>

          <!-- Difficulty, Sort & Status Filter Bar -->
          <section
            class="border-b border-border bg-muted/30 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div class="flex flex-wrap items-center gap-4">
              <label class="flex items-center gap-2 font-semibold text-muted-foreground">
                <span>Difficulty</span>
                <select
                  v-model="filters.difficulty"
                  class="px-2.5 py-1 rounded-lg border border-input bg-card text-foreground font-normal cursor-pointer transition-all duration-200 hover:border-primary/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">All</option>
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </label>

              <label class="flex items-center gap-2 font-semibold text-muted-foreground">
                <span>Sort by:</span>
                <select
                  v-model="filters.sort"
                  class="px-2.5 py-1 rounded-lg border border-input bg-card text-foreground font-normal cursor-pointer transition-all duration-200 hover:border-primary/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                >
                  <option value="latest">Latest</option>
                  <option value="rating">Highest Rated</option>
                  <option value="saves">Most Saved</option>
                  <option value="time">Cooking Time</option>
                </select>
              </label>

              <label
                v-if="role === 'ADMIN'"
                class="flex items-center gap-2 font-semibold text-muted-foreground"
              >
                <span>Status</span>
                <select
                  v-model="filters.status"
                  class="px-2.5 py-1 rounded-lg border border-input bg-card text-foreground font-normal cursor-pointer transition-all duration-200 hover:border-primary/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">All (Admin)</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="HIDDEN">Hidden</option>
                </select>
              </label>
            </div>

            <div class="flex items-center gap-2.5">
              <Transition name="filter-chip">
                <button
                  v-if="hasActiveFilters"
                  type="button"
                  @click="resetFilters"
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border bg-card hover:bg-muted text-foreground font-medium transition-all duration-200 hover:border-primary/50 active:scale-95 cursor-pointer"
                >
                  <RotateCcw class="w-3 h-3 text-primary" />
                  <span>Clear Filters</span>
                </button>
              </Transition>
            </div>
          </section>
        </div>
      </Transition>
    </div>

    <div class="relative flex-1 flex flex-col">
      <div
        v-if="role === 'PUBLIC'"
        class="w-full min-h-(--shell-viewport-height,calc(100vh-3.5rem)) shrink-0 flex"
      >
        <HeroBanner
          fullscreen
          title="Discover Cook"
          subtitle="& Share."
          description="Explore authentic Cambodian and homemade recipes powered live by the NestJS + PostgreSQL API."
          :cta-label="heroCtaLabel"
          :image-src="heroBg"
          :stat-value="loadingInitial && recipes.length === 0 ? '...' : `${meta.totalItems}`"
          stat-label="Matching recipes in the live catalog."
          :avatar-names="['VK', 'SP', 'DC']"
          @cta="handleHeroCta"
        />
      </div>

      <!-- Recipe Grid (YouTube-style incremental 12-card feed) -->
      <section ref="gridSectionRef" class="px-4 sm:px-6 py-8 space-y-6">
        <div
          v-if="loadingInitial && recipes.length === 0"
          role="status"
          aria-busy="true"
          aria-label="Loading recipes"
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          <RecipeCardSkeleton v-for="n in PAGE_SIZE" :key="n" />
        </div>

        <div
          v-else-if="initialError"
          class="rounded-xl border border-border bg-card p-10 text-center space-y-3"
        >
          <p class="text-sm font-medium text-muted-foreground">
            {{ initialError }}
          </p>
          <AppButton size="sm" variant="outline" @click="loadInitialFeed(true)"> Retry </AppButton>
        </div>

        <div
          v-else-if="hasLoadedOnce && recipes.length === 0"
          class="rounded-xl border border-border bg-card p-10 text-center space-y-3"
        >
          <p class="text-sm font-medium text-muted-foreground">
            No recipes match your current filters.
          </p>
          <AppButton v-if="hasActiveFilters" size="sm" variant="outline" @click="resetFilters">
            Reset Filters
          </AppButton>
        </div>

        <TransitionGroup
          v-else-if="recipes.length > 0"
          name="recipe-grid"
          tag="div"
          appear
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          <RecipeCard
            v-for="(rec, index) in recipes"
            :key="rec.id"
            :style="cardStaggerStyle(index)"
            :recipe="rec"
            :is-show-author-avatar="role !== 'PUBLIC'"
            :author-name="rec.author?.name ?? 'Chef'"
            :category-name="rec.category?.name ?? 'General'"
            :rating="formatRecipeRating(rec)"
            @select="(id) => router.push(`/recipes/${id}`)"
          />
        </TransitionGroup>

        <!-- YouTube-style Load-More Skeleton Shimmer Row -->
        <div
          v-if="loadingMore"
          role="status"
          aria-busy="true"
          aria-label="Loading more recipes"
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          <RecipeCardSkeleton v-for="n in LOAD_MORE_SKELETON_COUNT" :key="`more-${n}`" />
        </div>

        <!-- Scroll Sentinel & Feed Status -->
        <div
          ref="sentinelRef"
          class="flex flex-col items-center justify-center gap-2 py-2 text-xs text-muted-foreground"
        >
          <span v-if="loadingMore" class="inline-flex items-center gap-1.5 font-medium">
            <Loader2 class="w-3.5 h-3.5 animate-spin text-primary" />
            <span>Loading more recipes...</span>
          </span>

          <div
            v-else-if="loadMoreError"
            class="inline-flex items-center gap-3 rounded-full border border-border bg-card px-4 py-1.5"
          >
            <span>{{ loadMoreError }}</span>
            <button
              type="button"
              @click="loadNextPage()"
              class="font-semibold text-primary hover:underline cursor-pointer"
            >
              Retry
            </button>
          </div>

          <div
            v-else-if="!hasMore && recipes.length > 0 && role !== 'PUBLIC'"
            class="inline-flex items-center gap-3 text-[11px]"
          >
            <span>New recipes are coming soon!</span>
          </div>
        </div>
      </section>

      <div v-if="role === 'PUBLIC' && recipes.length > 0" class="px-4 sm:px-6 pb-8">
        <p class="text-sm text-muted-foreground text-center">
          Sign in to see more, save recipes and create your own!
        </p>
      </div>

      <div v-if="role === 'PUBLIC'">
        <AppFooter
          :role="role"
          @navigate="
            (path) => {
              void router.push(path)
            }
          "
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.recipe-grid-enter-active {
  transition:
    opacity 380ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 380ms cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: var(--card-enter-delay, 0ms);
}

.recipe-grid-leave-active {
  transition:
    opacity 180ms ease-in,
    transform 180ms ease-in;
}

.recipe-grid-enter-from {
  opacity: 0;
  transform: translateY(16px) scale(0.97);
}

.recipe-grid-leave-to {
  opacity: 0;
  transform: scale(0.97);
}

.recipe-grid-move {
  transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
}

.filter-chip-enter-active,
.filter-chip-leave-active {
  transition:
    opacity 200ms ease,
    transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.filter-chip-enter-from,
.filter-chip-leave-to {
  opacity: 0;
  transform: scale(0.92);
}

.filter-drawer-enter-active {
  transition:
    opacity 240ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
    max-height 280ms cubic-bezier(0.22, 1, 0.36, 1);
  max-height: 280px;
}

.filter-drawer-leave-active {
  transition:
    opacity 180ms ease-in,
    transform 180ms ease-in,
    max-height 220ms ease-in;
  max-height: 280px;
}

.filter-drawer-enter-from,
.filter-drawer-leave-to {
  opacity: 0;
  transform: translateY(-6px);
  max-height: 0;
}

@media (prefers-reduced-motion: reduce) {
  .recipe-grid-enter-active,
  .recipe-grid-leave-active,
  .recipe-grid-move,
  .filter-chip-enter-active,
  .filter-chip-leave-active,
  .filter-drawer-enter-active,
  .filter-drawer-leave-active {
    transition: none !important;
    transition-delay: 0ms !important;
  }
}
</style>
