<script setup lang="ts">
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import { computed, ref, watch } from 'vue'
import {
  BarChart3,
  Bookmark,
  Clock,
  Eye,
  EyeOff,
  Flag,
  Lock,
  LogIn,
  Pencil,
  Star,
  Trash2,
  UserPlus,
  Utensils,
  X,
} from 'lucide-vue-next'
import type { IngredientItem, RecipeStepItem, Tag, ViewerRole } from '@/api/types'
import AppButton from '../button/AppButton.vue'
import RecipeCommentItem, { type RecipeDetailReview } from './RecipeCommentItem.vue'

export type { RecipeDetailReview }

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

interface Props {
  recipe: RecipeDetailModel
  authorName: string
  authorAvatar?: string | null
  categoryName: string
  ingredients: IngredientItem[]
  steps: RecipeStepItem[]
  reviews: RecipeDetailReview[]
  averageRating?: number
  reviewCount?: number
  commentCount?: number
  currentUserId?: string | null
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
  currentUserId: null,
})

const emit = defineEmits<{
  (e: 'toggleSave'): void
  (e: 'toggleFollow'): void
  (e: 'toggleHide'): void
  (e: 'editRecipe'): void
  (e: 'deleteRecipe'): void
  (e: 'openAuthor', authorId: string): void
  (e: 'openAuth', mode: 'login' | 'register'): void
  (e: 'submitReview', payload: { rating: number | null; comment: string; parentId?: string | null }): void
  (e: 'deleteReview', reviewId: string): void
  (e: 'submitReport', reason: string): void
}>()

const checkedIds = ref<Set<string>>(new Set())
const imgFailed = ref(false)
const newRating = ref<number | null>(null)
const newComment = ref('')
const reviewError = ref('')
const activeReplyId = ref<string | null>(null)
const showReportForm = ref(false)
const reportReason = ref('')
const reportError = ref('')

function countNestedComments(items: RecipeDetailReview[]): number {
  let count = 0
  for (const item of items) {
    count += 1
    if (item.replies?.length) {
      count += countNestedComments(item.replies)
    }
  }
  return count
}

const ratedReviewCount = computed(() => {
  if (typeof props.reviewCount === 'number') return props.reviewCount
  return props.reviews.filter((r) => typeof r.rating === 'number' && r.rating > 0).length
})

const totalCommentCount = computed(() => {
  if (typeof props.commentCount === 'number') return props.commentCount
  return countNestedComments(props.reviews)
})

const avgRating = computed(() => {
  const numeric = Number(props.averageRating)
  if (Number.isFinite(numeric) && numeric > 0) {
    return numeric.toFixed(1)
  }
  const rated = props.reviews.filter((r) => typeof r.rating === 'number' && r.rating > 0)
  if (!rated.length) return 'New'
  const total = rated.reduce((sum, r) => sum + Number(r.rating ?? 0), 0)
  return (total / rated.length).toFixed(1)
})

watch(
  () => props.recipe.id,
  () => {
    checkedIds.value = new Set()
    showReportForm.value = false
    reviewError.value = ''
    reportError.value = ''
    activeReplyId.value = null
    newRating.value = null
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
  {
    icon: Star,
    label: 'Rating',
    value: `${avgRating.value}${props.showComments ? ` (${ratedReviewCount.value})` : ''}`,
  },
  { icon: Bookmark, label: 'Bookmarks', value: `${props.favoriteCount} saves` },
])

function matchaActionClass(active = false): string {
  const motion = 'transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95'
  if (active) {
    return `${motion} bg-background! text-primary! border-transparent! hover:bg-secondary! hover:text-secondary-foreground!`
  }
  return `${motion} border-primary-foreground/25! bg-primary-foreground/15! text-primary-foreground! hover:bg-primary-foreground/25! hover:text-primary-foreground!`
}

function revealStyle(delayMs: number): Record<string, string> {
  return { '--reveal-delay': `${delayMs}ms` }
}

function toggleIngredient(id: string) {
  const next = new Set(checkedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  checkedIds.value = next
}

function handleReview() {
  if (!newComment.value.trim()) {
    reviewError.value = 'Please enter a short review or comment before submitting.'
    return
  }
  reviewError.value = ''
  emit('submitReview', {
    rating: newRating.value,
    comment: newComment.value.trim(),
    parentId: null,
  })
  newComment.value = ''
  newRating.value = null
}

function handleReplySubmit(payload: { parentId: string; comment: string }) {
  activeReplyId.value = null
  emit('submitReview', {
    rating: null,
    comment: payload.comment,
    parentId: payload.parentId,
  })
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
  <div class="w-full relative min-h-105">
    <div
      :inert="role === 'PUBLIC'"
      :aria-hidden="role === 'PUBLIC' || undefined"
      :class="role === 'PUBLIC' ? 'public-blur-content blur-md select-none pointer-events-none' : ''"
      class="w-full space-y-6 transition-[filter,opacity] duration-300"
    >
    <!-- Title & Author Row + Hero Image -->
    <div class=" bg-primary text-primary-foreground overflow-hidden shadow-sm">
      <div class="flex flex-col gap-4 px-5 sm:px-6 pt-5 pb-4">
        <div
          class="detail-reveal flex flex-col flex-wrap gap-2"
          :style="revealStyle(0)"
        >
          <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-primary-foreground">
            {{ recipe.title }}
          </h1>
          <div class="flex items-center gap-2 flex-wrap">
            <span
              v-if="recipe.status === 'HIDDEN'"
              class="px-2.5 py-0.5 text-xs font-bold rounded-full bg-destructive text-destructive-foreground"
            >
              HIDDEN
            </span>
            <span
              v-for="tag in recipe.tags ?? []"
              :key="tag.id"
              class="px-2.5 py-0.5 text-[11px] font-medium rounded-full bg-background text-primary border border-primary-foreground/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-foreground/25"
            >
              #{{ tag.name }}
            </span>
          </div>
        </div>

        <div
          class="detail-reveal flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-primary-foreground/15"
          :style="revealStyle(70)"
        >
          <div v-if="role !== 'PUBLIC'" class="flex items-center gap-3">
            <button
              type="button"
              @click="emit('openAuthor', recipe.authorId)"
              class="flex items-center gap-3 text-left group cursor-pointer"
            >
              <UserAvatar
                :src="authorAvatar ?? null"
                :name="authorName"
                size="lg"
                shape="circle"
                variant="inverse"
                class="transition-transform duration-200 group-hover:scale-105"
              />
              <div>
                <p
                  class="text-sm font-bold text-primary-foreground group-hover:text-secondary transition-colors"
                >
                  {{ authorName }}
                </p>
                <p class="text-xs text-primary-foreground/80">
                  {{ categoryName }} · {{ String(recipe.createdAt ?? '').slice(0, 10) }}
                </p>
              </div>
            </button>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <AppButton
              v-if="role !== 'PUBLIC' && canFollow"
              size="sm"
              :disabled="actionBusy"
              :variant="isFollowing ? 'secondary' : 'ghost'"
              :class="matchaActionClass(isFollowing)"
              @click="emit('toggleFollow')"
            >
              {{ isFollowing ? 'Following' : 'Follow' }}
            </AppButton>
            <AppButton
              v-if="role !== 'PUBLIC'"
              size="sm"
              :disabled="actionBusy"
              :variant="isSaved ? 'secondary' : 'ghost'"
              :class="matchaActionClass(isSaved)"
              @click="emit('toggleSave')"
            >
              <Bookmark
                class="w-3.5 h-3.5 transition-transform duration-200"
                :class="isSaved ? 'fill-current scale-110' : ''"
              />
              <span>{{ isSaved ? 'Saved' : 'Save' }}</span>
            </AppButton>
            <AppButton
              v-if="role !== 'PUBLIC'"
              size="sm"
              :disabled="actionBusy"
              variant="ghost"
              :class="matchaActionClass()"
              @click="showReportForm = !showReportForm"
            >
              <Flag class="w-3.5 h-3.5 text-rose-200" />
              <span>Report</span>
            </AppButton>
            <AppButton
              v-if="canEditOrDelete"
              size="sm"
              :disabled="actionBusy"
              variant="ghost"
              :class="matchaActionClass()"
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
              class="border-primary-foreground/20! transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95"
              @click="emit('deleteRecipe')"
            >
              <Trash2 class="w-3.5 h-3.5" />
              <span>Delete</span>
            </AppButton>
            <AppButton
              v-if="role === 'ADMIN'"
              size="sm"
              :disabled="actionBusy"
              variant="ghost"
              :class="matchaActionClass()"
              @click="emit('toggleHide')"
            >
              <component :is="recipe.status === 'PUBLISHED' ? EyeOff : Eye" class="w-3.5 h-3.5" />
              <span>{{ recipe.status === 'PUBLISHED' ? 'Hide' : 'Publish' }}</span>
            </AppButton>
          </div>
        </div>
      </div>

      <!-- Report Box -->
      <Transition name="panel-slide">
        <form
          v-if="showReportForm"
          @submit.prevent="handleReport"
          class="mx-5 sm:mx-6 mb-4 p-4 rounded-xl border border-primary-foreground/20 bg-card text-card-foreground space-y-2 shadow-sm"
        >
          <label class="block text-xs font-semibold text-foreground">Report reason</label>
          <div class="flex flex-col sm:flex-row gap-2">
            <input
              v-model="reportReason"
              type="text"
              placeholder="Describe unsafe instructions or guideline violation..."
              class="flex-1 px-3 py-2 text-xs rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
            />
            <AppButton size="sm" variant="danger" type="submit">Submit Report</AppButton>
          </div>
          <p v-if="reportError" class="text-xs text-destructive">{{ reportError }}</p>
        </form>
      </Transition>

      <!-- Hero Image -->
      <div
        class="detail-reveal group/hero aspect-21/9 w-full overflow-hidden flex items-center justify-center"
        :style="revealStyle(120)"
      >
        <img
          v-if="recipe.imageUrl?.trim() && !imgFailed"
          :src="recipe.imageUrl.trim()"
          :alt="recipe.title"
          @error="imgFailed = true"
          class="w-full h-full object-cover transition-transform duration-700 ease-out group-hover/hero:scale-103"
        />
        <div v-else class="flex flex-col items-center gap-2 text-secondary-foreground/75">
          <Utensils
            class="w-10 h-10 opacity-50 transition-transform duration-300 group-hover/hero:scale-110"
          />
          <span class="text-xs font-medium">{{ recipe.title }}</span>
        </div>
      </div>
    </div>

    <div class="space-y-6 px-6 pb-6">
      <!-- 4 Quick Stats Row -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          v-for="(stat, idx) in stats"
          :key="stat.label"
          :style="revealStyle(160 + idx * 45)"
          class="detail-reveal group/stat flex items-center gap-3 px-4 py-3 rounded-full border border-border/85 bg-card shadow-2xs transition-all duration-250 ease-out hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-sm"
        >
          <div
            class="w-9 h-9 rounded-full bg-secondary flex items-center justify-center shrink-0 transition-transform duration-250 group-hover/stat:scale-110 group-hover/stat:rotate-3"
          >
            <component :is="stat.icon" class="w-4 h-4 text-primary" />
          </div>
          <div>
            <p class="text-[11px] text-muted-foreground">{{ stat.label }}</p>
            <p class="text-xs font-bold text-foreground">{{ stat.value }}</p>
          </div>
        </div>
      </div>

      <!-- Split View: Ingredients & Instructions -->
      <div class="grid grid-cols-1 md:grid-cols-3 items-start">
        <section
          class="detail-reveal md:col-span-1 px-5 sm:px-6 space-y-4 border-r border-border/85"
          :style="revealStyle(260)"
        >
          <h2 class="text-base font-bold text-foreground pb-2.5 border-b border-border/70">
            Ingredient
          </h2>
          <ul class="space-y-1.5">
            <li
              v-for="ing in ingredients"
              :key="ing.id"
              @click="toggleIngredient(ing.id)"
              class="flex items-start gap-2.5 text-xs cursor-pointer select-none px-2.5 py-2 rounded-lg transition-all duration-200 ease-out hover:bg-muted/70 hover:translate-x-1 active:scale-[0.99]"
            >
              <input
                type="checkbox"
                :checked="checkedIds.has(ing.id)"
                class="mt-0.5 accent-primary cursor-pointer transition-transform duration-150"
                @click.stop="toggleIngredient(ing.id)"
              />
              <span
                class="transition-colors duration-200"
                :class="{ 'line-through text-muted-foreground': checkedIds.has(ing.id) }"
              >
                <strong>{{ ing.quantity }} {{ ing.unit }}</strong> {{ ing.name }}
              </span>
            </li>
          </ul>
        </section>

        <section
          class="detail-reveal md:col-span-2 px-5 sm:px-6 space-y-4 border-l border-border/85"
          :style="revealStyle(320)"
        >
          <h2 class="text-base font-bold text-foreground pb-2.5 border-b border-border/70">
            Instruction
          </h2>
          <p
            v-if="recipe.description"
            class="text-xs sm:text-sm text-muted-foreground leading-relaxed"
          >
            {{ recipe.description }}
          </p>
          <ol class="space-y-2">
            <li
              v-for="step in steps"
              :key="step.id"
              class="group/step flex items-start gap-3 text-sm p-2 -mx-2 rounded-xl transition-colors duration-200 hover:bg-muted/45"
            >
              <span
                class="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200 group-hover/step:scale-110 group-hover/step:shadow-xs"
              >
                {{ step.stepNumber }}
              </span>
              <p class="text-xs sm:text-sm text-foreground leading-relaxed">
                {{ step.instruction }}
              </p>
            </li>
          </ol>
        </section>
      </div>

      <section
        v-if="showComments"
        :style="revealStyle(380)"
        class="detail-reveal space-y-4 shadow-2xs"
      >
        <h2 class="text-base font-bold text-foreground pb-2.5 border-b border-border/70">
          Comment ({{ totalCommentCount }})
        </h2>

        <form @submit.prevent="handleReview" class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <div class="flex items-center gap-1">
              <span class="text-xs text-muted-foreground mr-1">Rating:</span>
              <button
                v-for="star in 5"
                :key="star"
                type="button"
                @click="newRating = star"
                class="cursor-pointer p-0.5 transition-transform duration-150 hover:scale-125 active:scale-95"
                :aria-label="`Rate ${star} stars`"
              >
                <Star
                  class="w-4 h-4 transition-colors duration-150"
                  :class="
                    newRating !== null && star <= newRating
                      ? 'text-amber-500 fill-amber-500'
                      : 'text-muted-foreground/40'
                  "
                />
              </button>
              <button
                v-if="newRating !== null"
                type="button"
                @click="newRating = null"
                aria-label="Reset rating"
                title="Reset rating"
                class="ml-1 inline-flex items-center justify-center w-5 h-5 rounded-full border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              >
                <X class="w-3 h-3" />
              </button>
            </div>
          </div>
          <div class="flex flex-col sm:flex-row gap-2">
            <textarea
              v-model="newComment"
              rows="2"
              placeholder="Share your cooking notes or add another comment..."
              class="flex-1 px-3 text-xs border-b border-input bg-background text-foreground transition-colors duration-200 focus:outline-none focus:border-primary"
            />
            <AppButton size="sm" variant="primary" type="submit" :disabled="actionBusy">
              {{ newRating === null ? 'Post Comment' : 'Post Review' }}
            </AppButton>
          </div>
          <p v-if="reviewError" class="text-xs text-destructive">{{ reviewError }}</p>
        </form>

        <div v-if="reviews.length === 0" class="text-xs text-muted-foreground">
          No reviews yet. Be the first to rate this recipe!
        </div>
        <TransitionGroup v-else name="review-list" tag="div" class="space-y-3">
          <RecipeCommentItem
            v-for="rev in reviews"
            :key="rev.id"
            :comment="rev"
            :role="role"
            :current-user-id="currentUserId"
            :recipe-author-id="recipe.authorId"
            :active-reply-id="activeReplyId"
            :action-busy="actionBusy"
            @start-reply="activeReplyId = $event"
            @cancel-reply="activeReplyId = null"
            @submit-reply="handleReplySubmit"
            @delete-review="emit('deleteReview', $event)"
          />
        </TransitionGroup>
      </section>
      </div>
    </div>

    <!-- Centered Login Required Overlay for PUBLIC visitors -->
    <div
      v-if="role === 'PUBLIC'"
      role="region"
      aria-label="Login required to view recipe"
      class="auth-gate-reveal absolute inset-0 z-20 flex justify-center items-start pt-16 sm:pt-24 p-4 sm:p-6 bg-background/25 backdrop-blur-[2px] rounded-2xl"
    >
      <div
        class="sticky top-1/3 w-full max-w-md rounded-2xl border border-border/90 bg-card/95 backdrop-blur-md p-6 sm:p-8 text-center shadow-2xl space-y-4"
      >
        <div
          class="w-12 h-12 mx-auto rounded-2xl bg-primary text-white flex items-center justify-center"
        >
          <Lock class="w-5 h-5" />
        </div>
        <div class="space-y-1.5">
          <h2 class="text-lg font-extrabold tracking-tight text-foreground">Login Required</h2>
          <p class="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Sign in or create an account to view the full ingredients, cooking steps, and community comments for this recipe.
          </p>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <AppButton
            size="md"
            variant="primary"
            class="rounded-full! px-5! transition-all duration-200 hover:-translate-y-0.5 active:scale-95 shadow-xs"
            @click="emit('openAuth', 'login')"
          >
            <LogIn class="w-4 h-4" />
            <span>Login</span>
          </AppButton>
          <AppButton
            size="md"
            variant="outline"
            class="rounded-full! px-5! transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
            @click="emit('openAuth', 'register')"
          >
            <UserPlus class="w-4 h-4" />
            <span>Register</span>
          </AppButton>
        </div>
      </div>

      <!-- <div class="absolute inset-0 z-10 bg-background/25 backdrop-blur-[2px] rounded-2xl"></div> -->

    </div>
  </div>
</template>

<style scoped>
.detail-reveal {
  animation: detailRiseIn 0.52s cubic-bezier(0.22, 1, 0.36, 1) var(--reveal-delay, 0ms) both;
}

.public-blur-content {
  filter: blur(10px);
  opacity: 0.72;
  animation: publicBlurIn 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.auth-gate-reveal {
  animation: detailRiseIn 0.38s cubic-bezier(0.22, 1, 0.36, 1) 80ms both;
}

@keyframes publicBlurIn {
  from {
    filter: blur(0px);
    opacity: 1;
  }
  to {
    filter: blur(10px);
    opacity: 0.72;
  }
}

@keyframes detailRiseIn {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.panel-slide-enter-active,
.panel-slide-leave-active {
  transition:
    opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.panel-slide-enter-from,
.panel-slide-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.985);
}

.review-list-enter-active,
.review-list-leave-active {
  transition:
    opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.review-list-move {
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.review-list-enter-from,
.review-list-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

@media (prefers-reduced-motion: reduce) {
  .detail-reveal,
  .public-blur-content,
  .auth-gate-reveal {
    animation: none;
  }

  .detail-reveal,
  .auth-gate-reveal {
    opacity: 1;
    transform: none;
  }

  .panel-slide-enter-active,
  .panel-slide-leave-active,
  .review-list-enter-active,
  .review-list-leave-active,
  .review-list-move {
    transition: none;
  }
}
</style>
