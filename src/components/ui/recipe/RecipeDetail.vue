<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  BarChart3,
  Bookmark,
  Clock,
  Eye,
  EyeOff,
  Flag,
  Lock,
  Pencil,
  Star,
  Trash2,
  User,
  Utensils,
} from 'lucide-vue-next'
import type {
  IngredientItem,
  RecipeStepItem,
  Tag,
  ViewerRole,
} from '@/api/types'
import AppButton from '../button/AppButton.vue'

export interface RecipeDetailModel {
  id: string
  title: string
  description: string | null
  cookingTimeMinutes: number
  difficulty: string
  imageUrl: string | null
  status: string
  categoryId: string
  authorId: string
  createdAt: string
  tags?: Tag[]
}

export interface RecipeDetailReview {
  id: string
  rating: number
  comment: string | null
  reviewerName: string
  createdAt: string
}

interface Props {
  recipe: RecipeDetailModel
  authorName: string
  categoryName: string
  ingredients: IngredientItem[]
  steps: RecipeStepItem[]
  reviews: RecipeDetailReview[]
  averageRating?: number
  favoriteCount: number
  isSaved: boolean
  isFollowing: boolean
  role: ViewerRole
  showComments?: boolean
  canEditOrDelete?: boolean
  canFollow?: boolean
  actionBusy?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showComments: true,
  canEditOrDelete: false,
  canFollow: true,
  actionBusy: false,
})

const emit = defineEmits<{
  (e: 'toggleSave'): void
  (e: 'toggleFollow'): void
  (e: 'toggleHide'): void
  (e: 'editRecipe'): void
  (e: 'deleteRecipe'): void
  (e: 'openAuthor', authorId: string): void
  (e: 'openAuth', mode: 'login' | 'register'): void
  (e: 'submitReview', payload: { rating: number; comment: string }): void
  (e: 'deleteReview', reviewId: string): void
  (e: 'submitReport', reason: string): void
}>()

const checkedIds = ref<Set<string>>(new Set())
const imgFailed = ref(false)
const newRating = ref(5)
const newComment = ref('')
const reviewError = ref('')
const showReportForm = ref(false)
const reportReason = ref('')
const reportError = ref('')

const avgRating = computed(() => {
  const numeric = Number(props.averageRating)
  if (Number.isFinite(numeric) && numeric > 0) {
    return numeric.toFixed(1)
  }
  if (!props.reviews.length) return 'New'
  const total = props.reviews.reduce((sum, r) => sum + r.rating, 0)
  return (total / props.reviews.length).toFixed(1)
})

watch(
  () => props.recipe.id,
  () => {
    checkedIds.value = new Set()
    showReportForm.value = false
    reviewError.value = ''
    reportError.value = ''
  },
)

watch(
  () => props.recipe.imageUrl,
  () => {
    imgFailed.value = false
  },
)

const stats = computed(() => [
  { icon: Clock, label: 'Cook Time', value: `${props.recipe.cookingTimeMinutes} mins` },
  { icon: BarChart3, label: 'Difficulty', value: props.recipe.difficulty },
  { icon: Star, label: 'Rating', value: `${avgRating.value}${props.showComments ? ` (${props.reviews.length})` : ''}` },
  { icon: Bookmark, label: 'Bookmarks', value: `${props.favoriteCount} saves` },
])

function toggleIngredient(id: string) {
  const next = new Set(checkedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  checkedIds.value = next
}

function handleReview() {
  if (!newComment.value.trim()) {
    reviewError.value = 'Please enter a short review comment before submitting.'
    return
  }
  reviewError.value = ''
  emit('submitReview', { rating: newRating.value, comment: newComment.value.trim() })
  newComment.value = ''
}

function handleReport() {
  if (!reportReason.value.trim()) {
    reportError.value = 'Please provide a reason for reporting this recipe.'
    return
  }
  reportError.value = ''
  emit('submitReport', reportReason.value.trim())
  reportReason.value = ''
  showReportForm.value = false
}
</script>

<template>
  <div class="w-full space-y-6">
    <!-- Title & Author Row -->
    <div class="space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <h1 class="text-2xl sm:text-3xl font-extrabold text-foreground">{{ recipe.title }}</h1>
        <span
          v-if="recipe.status === 'HIDDEN'"
          class="px-2.5 py-0.5 text-xs font-bold rounded-full bg-destructive text-destructive-foreground"
        >
          HIDDEN
        </span>
        <span
          v-for="tag in recipe.tags ?? []"
          :key="tag.id"
          class="px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-secondary text-secondary-foreground border border-border"
        >
          #{{ tag.name }}
        </span>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-border">
        <div class="flex items-center gap-3">
          <button
            type="button"
            @click="emit('openAuthor', recipe.authorId)"
            class="flex items-center gap-3 text-left group cursor-pointer"
          >
            <div class="w-11 h-11 rounded-lg bg-secondary border border-border flex items-center justify-center group-hover:border-primary transition-colors">
              <User class="w-6 h-6 text-primary" />
            </div>
            <div>
              <p class="text-sm font-bold text-foreground group-hover:text-primary transition-colors">{{ authorName }}</p>
              <p class="text-xs text-muted-foreground">{{ categoryName }} · {{ String(recipe.createdAt ?? '').slice(0, 10) }}</p>
            </div>
          </button>
          <AppButton
            v-if="role !== 'PUBLIC' && canFollow"
            size="sm"
            :disabled="actionBusy"
            :variant="isFollowing ? 'primary' : 'outline'"
            @click="emit('toggleFollow')"
          >
            {{ isFollowing ? 'Following' : 'Follow' }}
          </AppButton>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <AppButton
            size="sm"
            :disabled="actionBusy"
            :variant="isSaved ? 'primary' : 'outline'"
            @click="emit('toggleSave')"
          >
            <Bookmark class="w-3.5 h-3.5" />
            <span>{{ isSaved ? 'Saved' : 'Save' }}</span>
          </AppButton>
          <AppButton
            v-if="role !== 'PUBLIC'"
            size="sm"
            :disabled="actionBusy"
            variant="outline"
            @click="showReportForm = !showReportForm"
          >
            <Flag class="w-3.5 h-3.5 text-destructive" />
            <span>Report</span>
          </AppButton>
          <AppButton
            v-if="canEditOrDelete"
            size="sm"
            :disabled="actionBusy"
            variant="outline"
            @click="emit('editRecipe')"
          >
            <Pencil class="w-3.5 h-3.5" />
            <span>Edit</span>
          </AppButton>
          <AppButton
            v-if="canEditOrDelete"
            size="sm"
            :disabled="actionBusy"
            variant="danger"
            @click="emit('deleteRecipe')"
          >
            <Trash2 class="w-3.5 h-3.5" />
            <span>Delete</span>
          </AppButton>
          <AppButton
            v-if="role === 'ADMIN'"
            size="sm"
            :disabled="actionBusy"
            variant="secondary"
            @click="emit('toggleHide')"
          >
            <component :is="recipe.status === 'PUBLISHED' ? EyeOff : Eye" class="w-3.5 h-3.5" />
            <span>{{ recipe.status === 'PUBLISHED' ? 'Hide' : 'Publish' }}</span>
          </AppButton>
        </div>
      </div>

      <!-- Report Box -->
      <form
        v-if="showReportForm"
        @submit.prevent="handleReport"
        class="p-4 rounded-xl border border-border bg-muted/50 space-y-2"
      >
        <label class="block text-xs font-semibold text-foreground">Report reason</label>
        <div class="flex flex-col sm:flex-row gap-2">
          <input
            v-model="reportReason"
            type="text"
            placeholder="Describe unsafe instructions or guideline violation..."
            class="flex-1 px-3 py-2 text-xs rounded-lg border border-input bg-card focus:outline-none focus:border-primary"
          />
          <AppButton size="sm" variant="danger" type="submit">Submit Report</AppButton>
        </div>
        <p v-if="reportError" class="text-xs text-destructive">{{ reportError }}</p>
      </form>
    </div>

    <!-- Hero Image -->
    <div class="aspect-21/9 w-full rounded-2xl border border-border bg-muted overflow-hidden flex items-center justify-center">
      <img
        v-if="recipe.imageUrl?.trim() && !imgFailed"
        :src="recipe.imageUrl.trim()"
        :alt="recipe.title"
        @error="imgFailed = true"
        class="w-full h-full object-cover"
      />
      <div v-else class="flex flex-col items-center gap-2 text-muted-foreground">
        <Utensils class="w-10 h-10 opacity-40" />
        <span class="text-xs">{{ recipe.title }}</span>
      </div>
    </div>

    <!-- 4 Quick Stats Row -->
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="flex items-center gap-3 p-3 rounded-full border border-border bg-card"
      >
        <div class="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0">
          <component :is="stat.icon" class="w-4 h-4 text-primary" />
        </div>
        <div>
          <p class="text-[11px] text-muted-foreground">{{ stat.label }}</p>
          <p class="text-xs font-bold text-foreground">{{ stat.value }}</p>
        </div>
      </div>
    </div>

    <!-- Split View: Ingredients & Instructions -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
      <section class="md:col-span-1 rounded-xl border border-border bg-card p-5 space-y-3">
        <h2 class="text-base font-bold text-foreground">Ingredient</h2>
        <ul class="space-y-2">
          <li
            v-for="ing in ingredients"
            :key="ing.id"
            @click="toggleIngredient(ing.id)"
            class="flex items-start gap-2.5 text-xs cursor-pointer select-none p-1.5 rounded hover:bg-muted/60"
          >
            <input
              type="checkbox"
              :checked="checkedIds.has(ing.id)"
              class="mt-0.5 accent-primary cursor-pointer"
              @click.stop="toggleIngredient(ing.id)"
            />
            <span :class="{ 'line-through text-muted-foreground': checkedIds.has(ing.id) }">
              <strong>{{ ing.quantity }} {{ ing.unit }}</strong> {{ ing.name }}
            </span>
          </li>
        </ul>
      </section>

      <section class="md:col-span-2 rounded-xl p-5 space-y-3">
        <h2 class="text-base font-bold text-foreground">Instruction</h2>
        <p v-if="recipe.description" class="text-xs text-muted-foreground">{{ recipe.description }}</p>
        <ol class="space-y-3">
          <li
            v-for="step in steps"
            :key="step.id"
            class="flex items-start gap-3 text-sm"
          >
            <span class="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
              {{ step.stepNumber }}
            </span>
            <p class="text-xs sm:text-sm text-foreground leading-relaxed">{{ step.instruction }}</p>
          </li>
        </ol>
      </section>
    </div>

    <!-- Comment & Reviews Section (Hidden behind auth gate for Public per flowchart) -->
    <section
      v-if="!showComments"
      class="rounded-xl border border-dashed border-border bg-card p-6 text-center space-y-3"
    >
      <div class="w-10 h-10 rounded-full bg-secondary mx-auto flex items-center justify-center">
        <Lock class="w-5 h-5 text-primary" />
      </div>
      <div class="space-y-1">
        <h2 class="text-base font-bold text-foreground">Comments & Ratings Locked for Guests</h2>
        <p class="text-xs text-muted-foreground max-w-md mx-auto">
          Sign in or register an account to read community comments, rate recipes, bookmark favorites, follow chefs, or submit moderation reports.
        </p>
      </div>
      <div class="flex items-center justify-center gap-2">
        <AppButton size="sm" variant="outline" @click="emit('openAuth', 'login')">Sign In</AppButton>
        <AppButton size="sm" variant="primary" @click="emit('openAuth', 'register')">Create Account</AppButton>
      </div>
    </section>

    <section v-else class="rounded-xl border border-border bg-card p-5 space-y-4">
      <h2 class="text-base font-bold text-foreground">Comment ({{ reviews.length }})</h2>

      <form @submit.prevent="handleReview" class="space-y-2 pb-4 border-b border-border">
        <div class="flex items-center gap-1">
          <span class="text-xs text-muted-foreground mr-2">Rating:</span>
          <button
            v-for="star in 5"
            :key="star"
            type="button"
            @click="newRating = star"
            class="cursor-pointer p-0.5"
            :aria-label="`Rate ${star} stars`"
          >
            <Star
              class="w-4 h-4"
              :class="star <= newRating ? 'text-amber-500 fill-amber-500' : 'text-muted-foreground/40'"
            />
          </button>
        </div>
        <div class="flex flex-col sm:flex-row gap-2">
          <textarea
            v-model="newComment"
            rows="2"
            placeholder="Share your cooking notes..."
            class="flex-1 px-3 py-2 text-xs rounded-lg border border-input bg-background focus:outline-none focus:border-primary"
          />
          <AppButton size="sm" variant="primary" type="submit">Post Review</AppButton>
        </div>
        <p v-if="reviewError" class="text-xs text-destructive">{{ reviewError }}</p>
      </form>

      <div v-if="reviews.length === 0" class="text-xs text-muted-foreground">
        No reviews yet. Be the first to rate this recipe!
      </div>
      <div v-else class="space-y-3">
        <div
          v-for="rev in reviews"
          :key="rev.id"
          class="flex items-start justify-between gap-3 p-3 rounded-lg bg-muted/40 border border-border"
        >
          <div class="space-y-1">
            <div class="flex items-center gap-2 text-xs">
              <span class="font-bold text-foreground">{{ rev.reviewerName }}</span>
              <span class="text-amber-500 font-semibold">{{ '★'.repeat(rev.rating) }}</span>
              <span class="text-muted-foreground">{{ String(rev.createdAt ?? '').slice(0, 10) }}</span>
            </div>
            <p class="text-xs text-foreground">{{ rev.comment }}</p>
          </div>
          <button
            v-if="role === 'ADMIN'"
            type="button"
            @click="emit('deleteReview', rev.id)"
            aria-label="Delete review"
            class="text-muted-foreground hover:text-destructive cursor-pointer p-1"
          >
            <Trash2 class="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
