<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Bookmark, BookmarkMinus, Loader2, Menu, RotateCcw, Search, X } from 'lucide-vue-next'
import type { Category, CleanRecipeView, Difficulty, RecipeSortOption, Tag } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import RecipeCard from '@/components/ui/card/RecipeCard.vue'
import RecipeCardSkeleton from '@/components/ui/card/RecipeCardSkeleton.vue'
import { useNotification } from '@/composables/useNotification'
import { accountRequests } from '@/requests/account.requests'
import { recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const SKELETON_COUNT = 6

interface RawFavoriteEntry {
  userId?: string
  recipeId?: string
  createdAt?: string
  recipe?: Partial<CleanRecipeView> | null
}

type SavedRecipeItem = CleanRecipeView & { savedAt?: string }

const router = useRouter()
const { notifyClientError, notifySuccess } = useNotification()

const loading = ref(true)
const loadError = ref<string | null>(null)
const unsavingId = ref<string | null>(null)
const showFilterDrawer = ref(false)
const favorites = ref<SavedRecipeItem[]>([])

const filters = reactive<{
  q: string
  categoryId: string
  tagId: string
  difficulty: '' | Difficulty
  sort: RecipeSortOption
}>({
  q: '',
  categoryId: '',
  tagId: '',
  difficulty: '',
  sort: 'latest',
})

function normalizeFavorite(entry: CleanRecipeView | RawFavoriteEntry): SavedRecipeItem | null {
  if ('recipe' in entry) {
    const rec = entry.recipe
    if (!rec || !rec.id) return null
    return {
      id: rec.id,
      title: rec.title ?? 'Untitled Recipe',
      description: rec.description ?? null,
      cookingTimeMinutes: Number(rec.cookingTimeMinutes ?? 0),
      difficulty: rec.difficulty ?? 'MEDIUM',
      imageUrl: rec.imageUrl ?? null,
      status: rec.status ?? 'PUBLISHED',
      categoryId: rec.categoryId ?? rec.category?.id ?? '',
      authorId: rec.authorId ?? rec.author?.id ?? '',
      createdAt: rec.createdAt ?? entry.createdAt ?? '',
      updatedAt: rec.updatedAt ?? entry.createdAt ?? '',
      author: rec.author ?? null,
      category: rec.category ?? null,
      ingredients: rec.ingredients ?? [],
      steps: rec.steps ?? [],
      tags: rec.tags ?? [],
      averageRating: Number(rec.averageRating ?? 0),
      reviewCount: Number(rec.reviewCount ?? 0),
      favoriteCount: Number(rec.favoriteCount ?? 0),
      isFavorited: true,
      savedAt: entry.createdAt,
    }
  }

  return {
    ...entry,
    tags: entry.tags ?? [],
    ingredients: entry.ingredients ?? [],
    steps: entry.steps ?? [],
    averageRating: Number(entry.averageRating ?? 0),
    reviewCount: Number(entry.reviewCount ?? 0),
    favoriteCount: Number(entry.favoriteCount ?? 0),
    isFavorited: true,
  }
}

const availableCategories = computed<Category[]>(() => {
  const map = new Map<string, Category>()
  for (const item of favorites.value) {
    if (item.category?.id && item.category.name) {
      map.set(item.category.id, item.category)
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
})

const availableTags = computed<Tag[]>(() => {
  const map = new Map<string, Tag>()
  for (const item of favorites.value) {
    for (const tag of item.tags ?? []) {
      if (tag.id && tag.name) {
        map.set(tag.id, tag)
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
})

const hasActiveFilters = computed(() =>
  Boolean(
    filters.q.trim() ||
    filters.categoryId ||
    filters.tagId ||
    filters.difficulty ||
    filters.sort !== 'latest',
  ),
)

const hasDrawerFilters = computed(() =>
  Boolean(filters.q.trim() || filters.tagId || filters.difficulty || filters.sort !== 'latest'),
)

const filteredFavorites = computed<SavedRecipeItem[]>(() => {
  const query = filters.q.trim().toLowerCase()
  const list = favorites.value.filter((rec) => {
    if (filters.categoryId) {
      const catId = rec.category?.id ?? rec.categoryId
      if (catId !== filters.categoryId) return false
    }
    if (filters.tagId) {
      if (!rec.tags?.some((tag) => tag.id === filters.tagId)) return false
    }
    if (filters.difficulty && rec.difficulty !== filters.difficulty) {
      return false
    }
    if (query) {
      const haystack = `${rec.title} ${rec.description ?? ''} ${rec.author?.name ?? ''} ${rec.category?.name ?? ''}`.toLowerCase()
      if (!haystack.includes(query)) return false
    }
    return true
  })

  const sorted = [...list]
  if (filters.sort === 'rating') {
    sorted.sort((a, b) => Number(b.averageRating) - Number(a.averageRating))
  } else if (filters.sort === 'saves') {
    sorted.sort((a, b) => Number(b.favoriteCount) - Number(a.favoriteCount))
  } else if (filters.sort === 'time') {
    sorted.sort((a, b) => Number(a.cookingTimeMinutes) - Number(b.cookingTimeMinutes))
  } else {
    sorted.sort((a, b) =>
      String(b.savedAt ?? b.createdAt).localeCompare(String(a.savedAt ?? a.createdAt)),
    )
  }
  return sorted
})

function resetFilters() {
  filters.q = ''
  filters.categoryId = ''
  filters.tagId = ''
  filters.difficulty = ''
  filters.sort = 'latest'
}

function cardStaggerStyle(index: number): Record<string, string> {
  return { '--card-enter-delay': `${Math.min(index, 8) * 45}ms` }
}

function formatRecipeRating(recipe: CleanRecipeView): string {
  if (!recipe.reviewCount || recipe.reviewCount <= 0) return 'New'
  const numeric = Number(recipe.averageRating)
  return Number.isFinite(numeric) ? numeric.toFixed(1) : 'New'
}

async function loadSaved(force = false) {
  loading.value = true
  loadError.value = null
  try {
    const raw = (await accountRequests.loadFavorites(force)) as Array<
      CleanRecipeView | RawFavoriteEntry
    >
    favorites.value = (Array.isArray(raw) ? raw : [])
      .map(normalizeFavorite)
      .filter((item): item is SavedRecipeItem => item !== null)
  } catch (error) {
    const message = extractApiErrorMessage(error, 'Failed to load saved recipes.')
    loadError.value = message
    notifyClientError(message)
  } finally {
    loading.value = false
  }
}

async function unsave(recipeId: string) {
  if (unsavingId.value === recipeId) return
  unsavingId.value = recipeId
  try {
    await recipeRequests.toggleFavorite(recipeId)
    favorites.value = favorites.value.filter((item) => item.id !== recipeId)
    if (
      filters.categoryId &&
      !availableCategories.value.some((cat) => cat.id === filters.categoryId)
    ) {
      filters.categoryId = ''
    }
    if (filters.tagId && !availableTags.value.some((tag) => tag.id === filters.tagId)) {
      filters.tagId = ''
    }
    notifySuccess('Removed recipe from Saved Favorites.')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    unsavingId.value = null
  }
}

onMounted(() => {
  void loadSaved()
})
</script>

<template>
  <div class="flex flex-col flex-1">
    <div class="sticky top-0 z-20 bg-background">
      <!-- Category & Action Strip (matching ExplorePage) -->
      <section
        class="border-t border-b border-border bg-card px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors duration-200"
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
            v-for="cat in availableCategories"
            :key="cat.id"
            size="sm"
            :active="filters.categoryId === cat.id"
            class="transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
            @click="filters.categoryId = cat.id"
          >
            {{ cat.name }}
          </AppButton>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <span
            v-if="!loading"
            class="px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground text-[11px] font-semibold"
          >
            {{ favorites.length }} Saved
          </span>

          <AppButton
            size="sm"
            variant="outline"
            class="transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
            @click="router.push('/explore')"
          >
            Browse More
          </AppButton>

          <button
            type="button"
            aria-label="Toggle saved filters menu"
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
        </div>
      </section>

      <!-- Collapsible Tag Strip + Search, Difficulty & Sort Filter Bar -->
      <Transition name="filter-drawer">
        <div v-if="showFilterDrawer" class="overflow-hidden">
          <section
            v-if="availableTags.length"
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
              v-for="tag in availableTags"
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

          <section
            class="border-b border-border bg-muted/30 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div class="flex flex-wrap items-center gap-4">
              <div class="relative">
                <Search
                  class="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <input
                  v-model="filters.q"
                  type="search"
                  placeholder="Filter saved recipes..."
                  aria-label="Filter saved recipes"
                  class="pl-8 pr-3 py-1 rounded-lg border border-input bg-card text-foreground font-normal placeholder:text-muted-foreground transition-all duration-200 hover:border-primary/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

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
                  <option value="latest">Latest Saved</option>
                  <option value="rating">Highest Rated</option>
                  <option value="saves">Most Saved</option>
                  <option value="time">Cooking Time</option>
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

    <!-- Saved Recipes Grid -->
    <section class="px-4 sm:px-6 py-8 space-y-6">
      <div
        v-if="loading"
        role="status"
        aria-busy="true"
        aria-label="Loading saved recipes"
        class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
      >
        <RecipeCardSkeleton v-for="n in SKELETON_COUNT" :key="n" />
      </div>

      <div
        v-else-if="loadError"
        class="rounded-xl border border-border bg-card p-10 text-center space-y-3"
      >
        <p class="text-sm font-medium text-muted-foreground">
          {{ loadError }}
        </p>
        <AppButton size="sm" variant="outline" @click="loadSaved(true)">Retry</AppButton>
      </div>

      <div
        v-else-if="!favorites.length"
        class="rounded-xl border border-border bg-card p-10 text-center space-y-3"
      >
        <div
          class="w-11 h-11 mx-auto rounded-full bg-secondary text-primary flex items-center justify-center"
        >
          <Bookmark class="w-5 h-5" />
        </div>
        <div class="space-y-1">
          <p class="text-sm font-semibold text-foreground">You have not saved any recipes yet.</p>
          <p class="text-xs text-muted-foreground">
            Bookmark dishes you love while exploring to keep them handy here.
          </p>
        </div>
        <AppButton size="sm" variant="primary" @click="router.push('/explore')">
          Discover Recipes
        </AppButton>
      </div>

      <div
        v-else-if="!filteredFavorites.length"
        class="rounded-xl border border-border bg-card p-10 text-center space-y-3"
      >
        <p class="text-sm font-medium text-muted-foreground">
          No saved recipes match your current filters.
        </p>
        <AppButton size="sm" variant="outline" @click="resetFilters">Reset Filters</AppButton>
      </div>

      <TransitionGroup
        v-else
        name="recipe-grid"
        tag="div"
        appear
        class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
      >
        <RecipeCard
          v-for="(rec, index) in filteredFavorites"
          :key="rec.id"
          :style="cardStaggerStyle(index)"
          :recipe="rec"
          :author-name="rec.author?.name ?? 'Chef'"
          :category-name="rec.category?.name ?? 'General'"
          :rating="formatRecipeRating(rec)"
          @select="(id) => router.push(`/recipes/${id}`)"
        >
          <template #badge>
            <button
              type="button"
              :disabled="unsavingId === rec.id"
              :aria-label="`Remove ${rec.title} from saved recipes`"
              title="Remove bookmark"
              @click.stop="unsave(rec.id)"
              class="group/bm absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-background/90 backdrop-blur-xs border border-border/80 text-primary hover:bg-destructive hover:text-destructive-foreground hover:border-destructive shadow-xs text-[11px] font-semibold transition-all duration-200 cursor-pointer disabled:opacity-60"
            >
              <template v-if="unsavingId === rec.id">
                <Loader2 class="w-3.5 h-3.5 animate-spin" />
                <span>Removing...</span>
              </template>
              <template v-else>
                <Bookmark class="w-3.5 h-3.5 fill-current group-hover/bm:hidden" />
                <BookmarkMinus class="w-3.5 h-3.5 hidden group-hover/bm:block" />
                <span class="group-hover/bm:hidden">Saved</span>
                <span class="hidden group-hover/bm:inline">Remove</span>
              </template>
            </button>
          </template>
        </RecipeCard>
      </TransitionGroup>
    </section>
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
