<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type {
  Category,
  CleanRecipeView,
  CreateRecipePayload,
  ReviewItem,
  Tag,
} from '@/api/types'
import RecipeDetail, {
  type RecipeDetailReview,
} from '@/components/ui/recipe/RecipeDetail.vue'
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
const showEditModal = ref(false)
const savingEdit = ref(false)

const recipeId = computed(() => String(route.params.id ?? ''))
const isPublic = computed(() => role.value === 'PUBLIC')
const canEditOrDelete = computed(() => {
  if (!recipe.value || !user.value) return false
  if (role.value === 'ADMIN') return true
  return role.value === 'MEMBER' && recipe.value.authorId === user.value.id
})

const mappedReviews = computed<RecipeDetailReview[]>(() =>
  reviews.value.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    reviewerName: r.user?.name ?? 'Community Cook',
    createdAt: r.createdAt,
  })),
)

async function loadDetail(force = false) {
  if (!recipeId.value) return
  loading.value = true
  try {
    const [{ recipe: item, reviewsPayload }, taxonomy] = await Promise.all([
      recipeRequests.getDetail(recipeId.value, role.value, force),
      recipeRequests.listTaxonomy(),
    ])
    recipe.value = item
    categories.value = taxonomy.categories
    tags.value = taxonomy.tags

    if (reviewsPayload) {
      reviews.value = reviewsPayload.reviews
      averageRating.value = reviewsPayload.averageRating
    } else {
      reviews.value = []
      averageRating.value = item.averageRating
    }

    if (user.value && item.authorId !== user.value.id) {
      const chefData = await recipeRequests.getChefWorkspace(item.authorId, force)
      isFollowing.value = chefData.followers.some(
        (f) => f.followerId === user.value?.id,
      )
    } else {
      isFollowing.value = false
    }
  } catch (error) {
    recipe.value = null
    notifyClientError(extractApiErrorMessage(error, 'Recipe not found or unavailable.'))
  } finally {
    loading.value = false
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
  if (!recipe.value) return
  try {
    const res = await recipeRequests.toggleFavorite(recipe.value.id)
    notifySuccess(res.favorited ? 'Saved to Favorites.' : 'Removed from Favorites.')
    await loadDetail(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function handleToggleFollow() {
  if (isPublic.value || !recipe.value) return
  try {
    const res = await recipeRequests.toggleFollowChef(recipe.value.authorId)
    isFollowing.value = res.following
    notifySuccess(res.following ? 'Following chef.' : 'Unfollowed chef.')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function handleSubmitReview(payload: { rating: number; comment: string }) {
  if (!recipe.value) return
  try {
    await recipeRequests.submitReview(recipe.value.id, payload)
    notifySuccess('Review posted to database.')
    await loadDetail(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function handleSubmitReport(reason: string) {
  if (!recipe.value) return
  try {
    await recipeRequests.reportRecipe(recipe.value.id, { reason })
    notifySuccess('Moderation report submitted for Admin review.', 'Reported')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function handleToggleHide() {
  if (!recipe.value || role.value !== 'ADMIN') return
  const nextStatus = recipe.value.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED'
  try {
    await adminRequests.setRecipeStatus(recipe.value.id, nextStatus)
    notifySuccess(`Recipe status updated to ${nextStatus}.`)
    await loadDetail(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function handleDeleteReview(reviewId: string) {
  if (!recipe.value || role.value !== 'ADMIN') return
  try {
    await adminRequests.deleteReview(reviewId, recipe.value.id)
    notifyInfo('Review deleted by Admin.')
    await loadDetail(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function handleEditSubmit(payload: CreateRecipePayload) {
  if (!recipe.value) return
  savingEdit.value = true
  try {
    if (role.value === 'ADMIN') {
      await adminRequests.updateRecipe(recipe.value.id, payload)
    } else {
      await recipeRequests.updateMemberRecipe(recipe.value.id, payload)
    }
    showEditModal.value = false
    notifySuccess('Recipe updated successfully.')
    await loadDetail(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    savingEdit.value = false
  }
}

async function handleDeleteRecipe() {
  if (!recipe.value) return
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
  }
}
</script>

<template>
  <section class="px-4 sm:px-6 py-6">
    <div v-if="loading" class="max-w-5xl mx-auto h-96 rounded-2xl border border-border bg-card animate-pulse" />

    <div
      v-else-if="!recipe"
      class="max-w-lg mx-auto rounded-xl border border-border bg-card p-8 text-center space-y-3"
    >
      <p class="text-sm font-semibold text-foreground">Recipe unavailable or hidden.</p>
      <button
        type="button"
        @click="router.push('/explore')"
        class="text-xs font-semibold text-primary hover:underline cursor-pointer"
      >
        Back to Explore
      </button>
    </div>

    <RecipeDetail
      v-else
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
