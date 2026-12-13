<script setup lang="ts">
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowUpRight,
  Award,
  Calendar,
  ChefHat,
  Loader2,
  Share2,
  Star,
  UserCheck,
  UserPlus,
  Users,
  Utensils,
} from 'lucide-vue-next'
import type { ChefProfile, CleanRecipeView, FollowEntry } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import RecipeCard from '@/components/ui/card/RecipeCard.vue'
import RecipeCardSkeleton from '@/components/ui/card/RecipeCardSkeleton.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

type ProfileTab = 'recipes' | 'followers' | 'following' | 'about'

const PAGE_SIZE = 12
const LOAD_MORE_SKELETON_COUNT = 3
const PREFETCH_OFFSET_PX = 320

const route = useRoute()
const router = useRouter()
const { user, role } = useAuthSession()
const { notifyClientError, notifySuccess } = useNotification()

const loading = ref(true)
const followBusy = ref(false)
const loadingMoreRecipes = ref(false)
const loadError = ref(false)
const loadMoreError = ref<string | null>(null)
const activeTab = ref<ProfileTab>('recipes')
const pageRootRef = ref<HTMLElement | null>(null)
const injectedScrollContainer = inject<Ref<HTMLElement | null> | null>('shellScrollContainer', null)
const sentinelRef = ref<HTMLElement | null>(null)
const profile = ref<ChefProfile | null>(null)
const followers = ref<FollowEntry[]>([])
const following = ref<FollowEntry[]>([])
const recipes = ref<CleanRecipeView[]>([])
const recipesPage = ref(1)
const recipesHasMore = ref(false)
let loadGeneration = 0
let sentinelObserver: IntersectionObserver | null = null
let attachedScrollEl: HTMLElement | null = null

const chefId = computed(() => String(route.params.id ?? ''))
const isOwnProfile = computed(() => user.value?.id === chefId.value)
const isFollowingChef = computed(() =>
  Boolean(user.value && followers.value.some((f) => (f.followerId ?? f.id) === user.value?.id)),
)

const roleBadgeLabel = computed(() => {
  const r = profile.value?.role
  if (r === 'MEMBER') return 'CHEF'
  if (r === 'ADMIN') return 'ADMIN'
  return 'COOK'
})

const totalSaves = computed(() =>
  recipes.value.reduce((sum, item) => sum + (item.favoriteCount ?? 0), 0),
)

const averageChefRating = computed(() => {
  const rated = recipes.value.filter((r) => (r.reviewCount ?? 0) > 0 && Number.isFinite(Number(r.averageRating)))
  if (rated.length === 0) return 'New'
  const total = rated.reduce((sum, r) => sum + Number(r.averageRating), 0)
  return (total / rated.length).toFixed(1)
})

const uniqueCategories = computed(() => {
  const map = new Map<string, string>()
  for (const rec of recipes.value) {
    if (rec.category?.id && rec.category.name) {
      map.set(rec.category.id, rec.category.name)
    }
  }
  return Array.from(map.values())
})

const uniqueTags = computed(() => {
  const map = new Map<string, string>()
  for (const rec of recipes.value) {
    for (const tag of rec.tags ?? []) {
      map.set(tag.id, tag.name)
    }
  }
  return Array.from(map.values())
})

const chefTagline = computed(() => {
  if (!profile.value) return ''
  if (uniqueCategories.value.length > 0) {
    return `Specializing in ${uniqueCategories.value.slice(0, 2).join(' & ')} recipes on CookShare.`
  }
  if (profile.value.role === 'ADMIN') {
    return 'CookShare culinary curator & community moderator.'
  }
  return 'Home chef sharing homemade dishes & culinary inspiration on CookShare.'
})

const joinedDateLabel = computed(() => {
  const raw = profile.value?.createdAt
  if (!raw) return null
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
})

function formatStatNumber(value: number): string {
  return new Intl.NumberFormat().format(value ?? 0)
}

function resolveFollowTargetId(item: FollowEntry, type: 'follower' | 'following'): string {
  if (type === 'follower') {
    return item.followerId ?? item.follower?.id ?? item.id ?? ''
  }
  return item.followingId ?? item.following?.id ?? item.id ?? ''
}

function resolveFollowName(item: FollowEntry, type: 'follower' | 'following'): string {
  return type === 'follower'
    ? (item.follower?.name ?? item.name ?? 'User')
    : (item.following?.name ?? item.name ?? 'User')
}

function resolveFollowAvatar(item: FollowEntry, type: 'follower' | 'following'): string | null | undefined {
  return type === 'follower'
    ? (item.follower?.avatarUrl ?? item.avatarUrl)
    : (item.following?.avatarUrl ?? item.avatarUrl)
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

function cardStaggerStyle(index: number): Record<string, string> {
  return { '--card-enter-delay': `${Math.min(index % PAGE_SIZE, 8) * 45}ms` }
}

function formatRecipeRating(recipe: CleanRecipeView): string {
  if (!recipe.reviewCount || recipe.reviewCount <= 0) return 'New'
  const numeric = Number(recipe.averageRating)
  return Number.isFinite(numeric) ? numeric.toFixed(1) : 'New'
}

function getScrollContainerElement(): HTMLElement | null {
  return (
    injectedScrollContainer?.value ??
    (pageRootRef.value?.closest('.thin-scrollbar') as HTMLElement | null) ??
    null
  )
}

function setupSentinelObserver(): void {
  sentinelObserver?.disconnect()
  sentinelObserver = null
  const scrollRoot = getScrollContainerElement()
  if (
    typeof IntersectionObserver === 'undefined' ||
    !sentinelRef.value ||
    !scrollRoot ||
    activeTab.value !== 'recipes'
  ) {
    return
  }
  sentinelObserver = new IntersectionObserver(
    (entries) => {
      if (
        entries.some((entry) => entry.isIntersecting) &&
        activeTab.value === 'recipes' &&
        !loadMoreError.value
      ) {
        void loadMoreChefRecipes()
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
  if (
    !root ||
    !sentinel ||
    root.clientHeight === 0 ||
    activeTab.value !== 'recipes' ||
    !recipesHasMore.value ||
    loadMoreError.value
  ) {
    return
  }
  const rootRect = root.getBoundingClientRect()
  const sentinelRect = sentinel.getBoundingClientRect()
  if (sentinelRect.top <= rootRect.bottom + PREFETCH_OFFSET_PX) {
    void loadMoreChefRecipes()
  }
}

function handleFeedScroll(): void {
  if (activeTab.value !== 'recipes') return
  const el = getScrollContainerElement()
  if (!el) return
  if (
    el.scrollHeight > el.clientHeight &&
    el.scrollTop + el.clientHeight >= el.scrollHeight - PREFETCH_OFFSET_PX &&
    !loadMoreError.value
  ) {
    void loadMoreChefRecipes()
  }
}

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

async function loadChef(force = false) {
  if (!chefId.value) return
  const currentGen = ++loadGeneration
  loading.value = true
  loadError.value = false
  loadMoreError.value = null
  try {
    const data = await recipeRequests.getChefWorkspace(chefId.value, force)
    if (currentGen !== loadGeneration) return
    profile.value = data.profile
    followers.value = data.followers
    following.value = data.following
    recipes.value = data.recipes.items
    recipesPage.value = data.recipes.meta?.page ?? 1
    recipesHasMore.value = Boolean(data.recipes.meta?.hasNext && data.recipes.items.length > 0)
    loading.value = false

    await nextTick()
    syncScrollListener()
    setupSentinelObserver()
    maybePrefetchNextIfSentinelVisible()
  } catch (error) {
    if (currentGen !== loadGeneration) return
    profile.value = null
    loadError.value = true
    notifyClientError(extractApiErrorMessage(error, 'Failed to load chef profile.'))
  } finally {
    if (currentGen === loadGeneration) {
      loading.value = false
    }
  }
}

async function loadMoreChefRecipes(): Promise<void> {
  if (!chefId.value || loading.value || loadingMoreRecipes.value || !recipesHasMore.value) {
    return
  }
  const currentGen = loadGeneration
  const nextPage = recipesPage.value + 1
  loadingMoreRecipes.value = true
  loadMoreError.value = null
  try {
    const res = await recipeRequests.listExplore(
      { authorId: chefId.value, page: nextPage, limit: PAGE_SIZE, sort: 'latest' },
      role.value,
    )
    if (currentGen !== loadGeneration) return
    const merged = mergeUniqueRecipes(recipes.value, res.items)
    const receivedNewCards = merged.length > recipes.value.length
    recipes.value = merged
    recipesPage.value = nextPage
    recipesHasMore.value = receivedNewCards ? Boolean(res.meta?.hasNext) : false

    await nextTick()
    maybePrefetchNextIfSentinelVisible()
  } catch (error) {
    if (currentGen !== loadGeneration) return
    loadMoreError.value = extractApiErrorMessage(error, 'Failed to load more recipes.')
  } finally {
    if (currentGen === loadGeneration) {
      loadingMoreRecipes.value = false
    }
  }
}

async function handleToggleFollow() {
  if (role.value === 'PUBLIC') {
    void router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  if (followBusy.value) return
  followBusy.value = true
  try {
    const res = await recipeRequests.toggleFollowChef(chefId.value)
    notifySuccess(res.following ? 'Following chef.' : 'Unfollowed chef.')
    await loadChef(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    followBusy.value = false
  }
}

async function handleShareProfile() {
  if (typeof window === 'undefined') return
  const url = window.location.href
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      notifySuccess('Chef profile link copied to clipboard.')
      return
    }
  } catch {
    // Fallback below if clipboard permission denied
  }
  notifySuccess(`Share URL: ${route.fullPath}`)
}

watch(
  () => chefId.value,
  () => {
    activeTab.value = 'recipes'
    void loadChef(true)
  },
)

watch(
  () => activeTab.value,
  async (tab) => {
    if (tab === 'recipes') {
      await nextTick()
      setupSentinelObserver()
      maybePrefetchNextIfSentinelVisible()
    } else {
      sentinelObserver?.disconnect()
      sentinelObserver = null
    }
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
  void loadChef()
})

onBeforeUnmount(() => {
  if (attachedScrollEl) {
    attachedScrollEl.removeEventListener('scroll', handleFeedScroll)
    attachedScrollEl = null
  }
  sentinelObserver?.disconnect()
  sentinelObserver = null
})
</script>

<template>
  <section ref="pageRootRef" class="mx-auto px-4 sm:px-6 pt-2 pb-12 space-y-8">
    <!-- Loading Skeleton matching Dribbble-style layout -->
    <div v-if="loading" role="status" aria-busy="true" aria-label="Loading chef profile" class="space-y-8 animate-pulse">
      <div class="rounded-3xl border border-border bg-card overflow-hidden">
        <div class="h-32 sm:h-44 bg-muted" />
        <div class="px-5 sm:px-8 pb-7 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div class="flex flex-col sm:flex-row sm:items-end gap-5">
            <div class="-mt-14 sm:-mt-18 w-28 h-28 sm:w-36 sm:h-36 rounded-3xl ring-4 ring-card bg-muted shrink-0" />
            <div class="space-y-3 pt-2">
              <div class="h-7 w-48 rounded-lg bg-muted" />
              <div class="h-4 w-72 rounded bg-muted/80" />
              <div class="flex gap-2.5">
                <div class="h-9 w-24 rounded-full bg-muted" />
                <div class="h-9 w-28 rounded-full bg-muted/80" />
              </div>
            </div>
          </div>
          <div class="flex items-center gap-8">
            <div v-for="n in 3" :key="n" class="space-y-1.5">
              <div class="h-3 w-14 rounded bg-muted/70" />
              <div class="h-6 w-12 rounded bg-muted" />
            </div>
          </div>
        </div>
      </div>
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading recipes"
        class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
      >
        <RecipeCardSkeleton v-for="n in 6" :key="n" />
      </div>
    </div>

    <!-- Error / Unavailable State -->
    <div
      v-else-if="loadError || !profile"
      class="rounded-2xl border border-border bg-card p-10 text-center space-y-3"
    >
      <p class="text-sm font-semibold text-foreground">Chef profile unavailable.</p>
      <p class="text-xs text-muted-foreground">We couldn’t retrieve this culinary profile right now.</p>
      <div class="flex justify-center gap-2 pt-1">
        <AppButton size="sm" variant="primary" @click="loadChef(true)">Retry</AppButton>
        <AppButton size="sm" variant="outline" @click="router.push('/explore')">Back to Explore</AppButton>
      </div>
    </div>

    <!-- Main Profile Showcase -->
    <template v-else>
      <!-- Atmospheric Cover + Identity Header Card -->
      <header class="profile-reveal  overflow-hidden">
        <!-- Soft Aurora Cover Banner -->
        <div class="profile-cover h-32 sm:h-44 w-full rounded-xl relative overflow-hidden">
          <div
            class="absolute -top-12 -left-10 w-80 h-60 rounded-full bg-primary/35 blur-3xl opacity-80"
            aria-hidden="true"
          />
          <div
            class="absolute -top-8 left-1/3 w-96 h-56 rounded-full bg-amber-300/30 dark:bg-emerald-500/20 blur-3xl"
            aria-hidden="true"
          />
          <div
            class="absolute -bottom-10 right-0 w-80 h-56 rounded-full bg-secondary/90 dark:bg-primary/25 blur-3xl"
            aria-hidden="true"
          />
          <div
            class="absolute inset-0 bg-linear-to-b from-transparent via-transparent to-card/20"
            aria-hidden="true"
          />
        </div>

        <!-- Identity & Stats Body -->
        <div class="px-5 sm:px-8 pb-7">
          <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <!-- Left: Overlapping Square-Rounded Portrait + Name + Subtitle + Pill Actions -->
            <div class="flex flex-col sm:flex-row sm:items-end gap-5 min-w-0">
              <div
                class="-mt-14 sm:-mt-18 w-28 h-28 sm:w-36 sm:h-36 rounded-full ring-4 ring-card bg-card shadow-lg overflow-hidden shrink-0 relative z-10"
              >
                <UserAvatar
                  :src="profile.avatarUrl"
                  :name="profile.name"
                  size="full"
                  shape="circle"
                  variant="matcha"
                  class="text-3xl! sm:text-4xl! border-0!"
                />
              </div>

              <div class="pt-1 sm:pt-4 space-y-3 min-w-0">
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center gap-2.5">
                    <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-none">
                      {{ profile.name }}
                    </h1>
                    <span
                      v-if="roleBadgeLabel == 'ADMIN' || roleBadgeLabel == 'CHEF' || roleBadgeLabel == 'COOK'"
                      class="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider rounded-md text-primary"
                    >
                      <ChefHat class="w-5 h-5" />
                    </span>
                  </div>
                  <p class="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-lg">
                    {{ chefTagline }}
                  </p>
                </div>

                <!-- Pill CTA Row -->
                <div class="flex flex-wrap items-center gap-2.5">
                  <template v-if="!isOwnProfile">
                    <AppButton
                      size="sm"
                      :disabled="followBusy"
                      :variant="isFollowingChef ? 'outline' : 'primary'"
                      class="rounded-full! px-5! py-2! font-semibold! transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
                      @click="handleToggleFollow"
                    >
                      <Loader2 v-if="followBusy" class="w-3.5 h-3.5 animate-spin" />
                      <component
                        v-else
                        :is="isFollowingChef ? UserCheck : UserPlus"
                        class="w-3.5 h-3.5"
                      />
                      <span>{{ isFollowingChef ? 'Following' : 'Follow' }}</span>
                    </AppButton>
                    <AppButton
                      size="sm"
                      variant="ghost"
                      class="rounded-full! font-semibold! transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
                      @click="handleShareProfile"
                    >
                      <Share2 class="w-3.5 h-3.5" />
                      <span>Share Profile</span>
                    </AppButton>
                  </template>
                  <template v-else>
                    <AppButton
                      size="sm"
                      variant="primary"
                      class="rounded-full! px-5! py-2! font-semibold! transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
                      @click="router.push(role === 'MEMBER' || role === 'ADMIN' ? '/member/recipes' : '/saved')"
                    >
                      <ChefHat class="w-3.5 h-3.5" />
                      <span>{{ role === 'MEMBER' || role === 'ADMIN' ? 'Recipe Studio' : 'Saved Cookbook' }}</span>
                    </AppButton>
                    <AppButton
                      size="sm"
                      variant="outline"
                      class="rounded-full! px-5! py-2! font-semibold! transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
                      @click="router.push('/settings/info')"
                    >
                      <span>Edit Profile</span>
                    </AppButton>
                  </template>
                </div>
              </div>
            </div>

            <!-- Right: Milestone Seals + Big Typographic Counters -->
            <div class="flex flex-col items-start lg:items-end justify-between gap-4 sm:gap-5 pt-1 lg:pt-4 shrink-0">
              <!-- Milestone Seals matching Dribbble Badges -->
              <!-- 3 Metric Columns: Followers / Following / Saves -->
              <div class="flex items-center gap-7 sm:gap-10">
                <button
                  type="button"
                  @click="activeTab = 'followers'"
                  class="text-left group cursor-pointer"
                >
                  <p class="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                    Followers
                  </p>
                  <p class="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                    {{ formatStatNumber(profile.followerCount) }}
                  </p>
                </button>

                <button
                  type="button"
                  @click="activeTab = 'following'"
                  class="text-left group cursor-pointer"
                >
                  <p class="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                    Following
                  </p>
                  <p class="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                    {{ formatStatNumber(profile.followingCount) }}
                  </p>
                </button>

                <button
                  type="button"
                  @click="activeTab = 'recipes'"
                  class="text-left group cursor-pointer"
                >
                  <p class="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                    Saves
                  </p>
                  <p class="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                    {{ formatStatNumber(totalSaves) }}
                  </p>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <!-- Horizontal Underline Tab Bar matching reference -->
      <nav
        aria-label="Profile navigation tabs"
        class="border-b border-border flex items-center gap-6 sm:gap-8 overflow-x-auto thin-scrollbar"
      >
        <button
          type="button"
          @click="activeTab = 'recipes'"
          :class="
            activeTab === 'recipes'
              ? 'text-foreground font-semibold border-foreground'
              : 'text-muted-foreground hover:text-foreground border-transparent'
          "
          class="pb-3 border-b-2 text-sm whitespace-nowrap transition-colors cursor-pointer"
        >
          Recipes
          <sup class="ml-0.5 text-[11px] font-semibold text-muted-foreground">
            {{ profile.recipeCount }}
          </sup>
        </button>

        <button
          type="button"
          @click="activeTab = 'followers'"
          :class="
            activeTab === 'followers'
              ? 'text-foreground font-semibold border-foreground'
              : 'text-muted-foreground hover:text-foreground border-transparent'
          "
          class="pb-3 border-b-2 text-sm whitespace-nowrap transition-colors cursor-pointer"
        >
          Followers
          <sup class="ml-0.5 text-[11px] font-semibold text-muted-foreground">
            {{ followers.length }}
          </sup>
        </button>

        <button
          type="button"
          @click="activeTab = 'following'"
          :class="
            activeTab === 'following'
              ? 'text-foreground font-semibold border-foreground'
              : 'text-muted-foreground hover:text-foreground border-transparent'
          "
          class="pb-3 border-b-2 text-sm whitespace-nowrap transition-colors cursor-pointer"
        >
          Following
          <sup class="ml-0.5 text-[11px] font-semibold text-muted-foreground">
            {{ following.length }}
          </sup>
        </button>

        <button
          type="button"
          @click="activeTab = 'about'"
          :class="
            activeTab === 'about'
              ? 'text-foreground font-semibold border-foreground'
              : 'text-muted-foreground hover:text-foreground border-transparent'
          "
          class="pb-3 border-b-2 text-sm whitespace-nowrap transition-colors cursor-pointer"
        >
          About
        </button>
      </nav>

      <!-- Tab 1: Showcase Recipes Grid -->
      <div v-show="activeTab === 'recipes'" class="space-y-6">
        <div
          v-if="!recipes.length"
          class="rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center space-y-2"
        >
          <Utensils class="w-7 h-7 mx-auto text-muted-foreground/50" />
          <p class="text-sm font-semibold text-foreground">No published recipes yet.</p>
          <p class="text-xs text-muted-foreground">
            Dishes shared by {{ profile.name }} will appear here.
          </p>
        </div>

        <template v-else>
          <TransitionGroup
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
              :author-name="rec.author?.name ?? profile.name"
              :author-avatar="rec.author?.avatarUrl ?? profile.avatarUrl"
              :category-name="rec.category?.name ?? 'General'"
              :rating="formatRecipeRating(rec)"
              @select="(id) => router.push(`/recipes/${id}`)"
            />
          </TransitionGroup>

          <!-- Explore-style Load-More Skeleton Shimmer Row -->
          <div
            v-if="loadingMoreRecipes"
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
            <span v-if="loadingMoreRecipes" class="inline-flex items-center gap-1.5 font-medium">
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
                @click="loadMoreChefRecipes()"
                class="font-semibold text-primary hover:underline cursor-pointer"
              >
                Retry
              </button>
            </div>

            <div v-else-if="recipesHasMore" class="flex justify-center pt-1">
              <AppButton
                size="sm"
                variant="outline"
                class="rounded-full! px-5!"
                @click="loadMoreChefRecipes()"
              >
                Load More Recipes
              </AppButton>
            </div>

            <div
              v-else-if="!recipesHasMore && recipes.length > 0"
              class="inline-flex items-center gap-3 text-[11px]"
            >
              <span>New recipes are coming soon!</span>
            </div>
          </div>
        </template>
      </div>

      <!-- Tab 2: Followers Directory -->
      <div v-show="activeTab === 'followers'" class="space-y-4">
        <div
          v-if="!followers.length"
          class="rounded-2xl border border-dashed border-border bg-card/60 p-10 text-center space-y-2"
        >
          <Users class="w-6 h-6 mx-auto text-muted-foreground/50" />
          <p class="text-sm font-semibold text-foreground">No followers yet.</p>
        </div>
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            v-for="item in followers"
            :key="resolveFollowTargetId(item, 'follower')"
            type="button"
            @click="router.push(`/chefs/${resolveFollowTargetId(item, 'follower')}`)"
            class="flex items-center justify-between gap-3 p-4 rounded-2xl border border-border bg-card hover:border-primary/60 hover:-translate-y-0.5 hover:shadow-sm transition-all text-left cursor-pointer"
          >
            <div class="flex items-center gap-3 min-w-0">
              <UserAvatar
                :src="resolveFollowAvatar(item, 'follower')"
                :name="resolveFollowName(item, 'follower')"
                size="lg"
                shape="rounded"
                variant="matcha"
              />
              <div class="min-w-0">
                <p class="text-sm font-bold text-foreground truncate">
                  {{ resolveFollowName(item, 'follower') }}
                </p>
                <p class="text-xs text-muted-foreground">Follower</p>
              </div>
            </div>
            <ArrowUpRight class="w-4 h-4 text-muted-foreground shrink-0" />
          </button>
        </div>
      </div>

      <!-- Tab 3: Following Directory -->
      <div v-show="activeTab === 'following'" class="space-y-4">
        <div
          v-if="!following.length"
          class="rounded-2xl border border-dashed border-border bg-card/60 p-10 text-center space-y-2"
        >
          <Users class="w-6 h-6 mx-auto text-muted-foreground/50" />
          <p class="text-sm font-semibold text-foreground">Not following anyone yet.</p>
        </div>
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <button
            v-for="item in following"
            :key="resolveFollowTargetId(item, 'following')"
            type="button"
            @click="router.push(`/chefs/${resolveFollowTargetId(item, 'following')}`)"
            class="flex items-center justify-between gap-3 p-4 rounded-2xl border border-border bg-card hover:border-primary/60 hover:-translate-y-0.5 hover:shadow-sm transition-all text-left cursor-pointer"
          >
            <div class="flex items-center gap-3 min-w-0">
              <UserAvatar
                :src="resolveFollowAvatar(item, 'following')"
                :name="resolveFollowName(item, 'following')"
                size="lg"
                shape="rounded"
                variant="matcha"
              />
              <div class="min-w-0">
                <p class="text-sm font-bold text-foreground truncate">
                  {{ resolveFollowName(item, 'following') }}
                </p>
                <p class="text-xs text-muted-foreground">Following</p>
              </div>
            </div>
            <ArrowUpRight class="w-4 h-4 text-muted-foreground shrink-0" />
          </button>
        </div>
      </div>

      <!-- Tab 4: Chef About & Specialties -->
      <div v-show="activeTab === 'about'" class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div class="md:col-span-2 rounded-2xl border border-border bg-card p-6 space-y-5">
          <div class="space-y-1.5">
            <h2 class="text-base font-bold text-foreground">About {{ profile.name }}</h2>
            <p class="text-sm text-muted-foreground leading-relaxed">
              {{ chefTagline }}
            </p>
          </div>

          <div v-if="uniqueCategories.length" class="space-y-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Kitchen Categories
            </h3>
            <div class="flex flex-wrap gap-2">
              <span
                v-for="catName in uniqueCategories"
                :key="catName"
                class="px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold"
              >
                {{ catName }}
              </span>
            </div>
          </div>

          <div v-if="uniqueTags.length" class="space-y-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Popular Tags
            </h3>
            <div class="flex flex-wrap gap-1.5">
              <span
                v-for="tagName in uniqueTags"
                :key="tagName"
                class="px-2.5 py-0.5 rounded-full border border-border bg-background text-muted-foreground text-xs"
              >
                #{{ tagName }}
              </span>
            </div>
          </div>
        </div>

        <aside class="rounded-2xl border border-border bg-card p-6 space-y-4">
          <h3 class="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Profile Highlights
          </h3>
          <dl class="space-y-3 text-sm">
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted-foreground inline-flex items-center gap-1.5">
                <Award class="w-4 h-4 text-primary" />
                Role
              </dt>
              <dd class="font-semibold text-foreground">{{ roleBadgeLabel }}</dd>
            </div>
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted-foreground inline-flex items-center gap-1.5">
                <Utensils class="w-4 h-4 text-primary" />
                Recipes
              </dt>
              <dd class="font-semibold text-foreground">{{ profile.recipeCount }}</dd>
            </div>
            <div class="flex items-center justify-between gap-2">
              <dt class="text-muted-foreground inline-flex items-center gap-1.5">
                <Star class="w-4 h-4 text-amber-500" />
                Avg Rating
              </dt>
              <dd class="font-semibold text-foreground">{{ averageChefRating }}</dd>
            </div>
            <div v-if="joinedDateLabel" class="flex items-center justify-between gap-2">
              <dt class="text-muted-foreground inline-flex items-center gap-1.5">
                <Calendar class="w-4 h-4 text-primary" />
                Joined
              </dt>
              <dd class="font-semibold text-foreground">{{ joinedDateLabel }}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </template>
  </section>
</template>

<style scoped>
.profile-cover {
  background: linear-gradient(
    125deg,
    color-mix(in srgb, var(--primary) 26%, var(--secondary)) 0%,
    color-mix(in srgb, var(--secondary) 85%, white) 48%,
    color-mix(in srgb, var(--primary) 16%, var(--card)) 100%
  );
}

.profile-reveal {
  animation: profileFadeIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes profileFadeIn {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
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

@media (prefers-reduced-motion: reduce) {
  .profile-reveal,
  .recipe-grid-enter-active,
  .recipe-grid-leave-active,
  .recipe-grid-move {
    animation: none !important;
    transition: none !important;
    transition-delay: 0ms !important;
    opacity: 1;
    transform: none;
  }
}
</style>
