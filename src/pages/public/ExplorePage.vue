<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Menu, RotateCcw, Sparkles, X } from 'lucide-vue-next'
import heroBg from '@/assets/bg.jpg'
import type {
  Category,
  CleanRecipeView,
  Difficulty,
  PaginationMeta,
  RecipeSortOption,
  RecipeStatus,
  Tag,
} from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import RecipeCard from '@/components/ui/card/RecipeCard.vue'
import HeroBanner from '@/components/ui/hero/HeroBanner.vue'
import AppFooter from '@/components/ui/navigation/AppFooter.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const route = useRoute()
const router = useRouter()
const { role } = useAuthSession()
const { notifyClientError } = useNotification()

const loading = ref(false)
const showFilterDrawer = ref(false)
const gridSectionRef = ref<HTMLElement | null>(null)
const recipes = ref<CleanRecipeView[]>([])
const categories = ref<Category[]>([])
const tags = ref<Tag[]>([])
const meta = ref<PaginationMeta>({
  totalItems: 0,
  page: 1,
  limit: 9,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
})

const filters = reactive<{
  q: string
  categoryId: string
  tagId: string
  difficulty: '' | Difficulty
  sort: RecipeSortOption
  status: '' | RecipeStatus
  page: number
}>({
  q: typeof route.query.q === 'string' ? route.query.q : '',
  categoryId: '',
  tagId: '',
  difficulty: '',
  sort: 'latest',
  status: '',
  page: 1,
})

// Public role uses limited preview per "Explore Page (Limit Recipe)" flowchart node.
const effectiveLimit = computed(() => (role.value === 'PUBLIC' ? 6 : 9))
const isPublicLimited = computed(() => role.value === 'PUBLIC')

async function loadData(force = false) {
  loading.value = true
  try {
    const [tax, catalog] = await Promise.all([
      recipeRequests.listTaxonomy(force),
      recipeRequests.listExplore(
        {
          q: filters.q.trim() || undefined,
          categoryId: filters.categoryId || undefined,
          tagId: filters.tagId || undefined,
          difficulty: filters.difficulty || undefined,
          sort: filters.sort,
          status: role.value === 'ADMIN' && filters.status ? filters.status : undefined,
          page: isPublicLimited.value ? 1 : filters.page,
          limit: effectiveLimit.value,
        },
        role.value,
        force,
      ),
    ])

    categories.value = tax.categories
    tags.value = tax.tags
    recipes.value = catalog.items
    meta.value = catalog.meta
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to load recipes.'))
  } finally {
    loading.value = false
  }
}

watch(
  () => route.query.q,
  (q) => {
    filters.q = typeof q === 'string' ? q : ''
    filters.page = 1
    void loadData()
  },
)

watch(
  () => [filters.categoryId, filters.tagId, filters.difficulty, filters.sort, filters.status],
  () => {
    filters.page = 1
    void loadData()
  },
)

watch(
  () => filters.page,
  () => {
    void loadData()
  },
)

watch(
  () => role.value,
  () => {
    filters.page = 1
    void loadData(true)
  },
)

onMounted(() => {
  void loadData()
})

function resetFilters() {
  filters.q = ''
  filters.categoryId = ''
  filters.tagId = ''
  filters.difficulty = ''
  filters.sort = 'latest'
  filters.status = ''
  filters.page = 1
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
  return { '--card-enter-delay': `${Math.min(index, 8) * 45}ms` }
}

function changePage(nextPage: number) {
  filters.page = nextPage
  if (gridSectionRef.value && typeof gridSectionRef.value.scrollIntoView === 'function') {
    gridSectionRef.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}
</script>

<template>
  <div class="grid grid-rows-1 h-full min-h-0">
    <div class="">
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
                <span
                  v-if="loading && recipes.length > 0"
                  class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground font-medium animate-pulse"
                >
                  <Sparkles class="w-3 h-3" />
                  <span>Updating...</span>
                </span>
              </Transition>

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

    <div class="flex-1  h-[calc(100svh-6.5rem)] sm:h-[calc(100svh-3.625rem)] min-h-0 flex flex-col overflow-y-auto thin-scrollbar">
      <div
        v-if="role === 'PUBLIC'"
        class="w-full "
      >
        <HeroBanner
          fullscreen
          title="Discover Cook"
          subtitle="& Share."
          description="Explore authentic Cambodian and homemade recipes powered live by the NestJS + PostgreSQL API."
          :cta-label="heroCtaLabel"
          :image-src="heroBg"
          :stat-value="`${meta.totalItems}`"
          stat-label="Matching recipes in the live catalog."
          :avatar-names="['VK', 'SP', 'DC']"
          @cta="handleHeroCta"
        />
      </div>

      <!-- Recipe Grid -->
      <section ref="gridSectionRef" class="px-4 sm:px-6 pt-6 pb-8 space-y-6">
        <Transition name="explore-stage" mode="out-in">
          <div
            v-if="loading && recipes.length === 0"
            key="skeletons"
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            <div
              v-for="n in 6"
              :key="n"
              class="h-64 rounded-xl border border-border bg-card animate-pulse"
            />
          </div>

          <div
            v-else-if="recipes.length === 0"
            key="empty"
            class="rounded-xl border border-border bg-card p-10 text-center space-y-3"
          >
            <p class="text-sm font-medium text-muted-foreground">
              No recipes match your current filters.
            </p>
            <AppButton size="sm" variant="outline" @click="resetFilters">Reset Filters</AppButton>
          </div>

          <TransitionGroup
            v-else
            key="grid"
            name="recipe-grid"
            tag="div"
            appear
            :class="
              loading ? 'opacity-65 scale-[0.995] pointer-events-none' : 'opacity-100 scale-100'
            "
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 transition-all duration-300 ease-out"
          >
            <RecipeCard
              v-for="(rec, index) in recipes"
              :key="rec.id"
              :style="cardStaggerStyle(index)"
              :recipe="rec"
              :author-name="rec.author?.name ?? 'Chef'"
              :category-name="rec.category?.name ?? 'General'"
              :rating="rec.reviewCount ? rec.averageRating.toFixed(1) : 'New'"
              @select="(id) => router.push(`/recipes/${id}`)"
            />
          </TransitionGroup>
        </Transition>

        <div
          v-if="!isPublicLimited && meta.totalPages > 1"
          class="flex items-center justify-center gap-2 pt-2"
        >
          <AppButton
            size="sm"
            :disabled="!meta.hasPrev || loading"
            class="transition-all duration-200 active:scale-95"
            @click="changePage(filters.page - 1)"
          >
            Prev
          </AppButton>
          <span class="px-2 text-xs text-muted-foreground font-medium">
            Page {{ meta.page }} / {{ meta.totalPages }}
          </span>
          <AppButton
            size="sm"
            :disabled="!meta.hasNext || loading"
            class="transition-all duration-200 active:scale-95"
            @click="changePage(filters.page + 1)"
          >
            Next
          </AppButton>
        </div>
      </section>
      <div v-if="role === 'PUBLIC'" class="mt-10">
        <AppFooter
          :role="role"
          :show-guest-limit="isPublicLimited && meta.totalItems > effectiveLimit"
          :shown-count="effectiveLimit"
          :total-count="meta.totalItems"
          :category-count="categories.length"
          :tag-count="tags.length"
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
.explore-stage-enter-active {
  transition:
    opacity 260ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.explore-stage-leave-active {
  transition:
    opacity 160ms ease-in,
    transform 160ms ease-in;
}

.explore-stage-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.explore-stage-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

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
  .explore-stage-enter-active,
  .explore-stage-leave-active,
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
