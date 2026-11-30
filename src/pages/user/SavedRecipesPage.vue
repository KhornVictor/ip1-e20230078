<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { BookmarkMinus } from 'lucide-vue-next'
import type { CleanRecipeView } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import RecipeCard from '@/components/ui/card/RecipeCard.vue'
import { useNotification } from '@/composables/useNotification'
import { accountRequests } from '@/requests/account.requests'
import { recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const router = useRouter()
const { notifyClientError, notifySuccess } = useNotification()

const loading = ref(true)
const favorites = ref<CleanRecipeView[]>([])

async function loadSaved(force = false) {
  loading.value = true
  try {
    favorites.value = await accountRequests.loadFavorites(force)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to load saved recipes.'))
  } finally {
    loading.value = false
  }
}

async function unsave(recipeId: string) {
  try {
    await recipeRequests.toggleFavorite(recipeId)
    notifySuccess('Removed recipe from Saved Favorites.')
    await loadSaved(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

onMounted(() => {
  void loadSaved()
})
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold text-foreground">Saved Recipes</h1>
        <p class="text-xs text-muted-foreground">Bookmarked favorites stored under your account (`GET /api/v1/user/favorites`).</p>
      </div>
      <AppButton size="sm" variant="outline" @click="router.push('/explore')">Browse More</AppButton>
    </div>

    <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      <div v-for="n in 3" :key="n" class="h-60 rounded-xl border border-border bg-card animate-pulse" />
    </div>

    <div
      v-else-if="!favorites.length"
      class="rounded-xl border border-border bg-card p-10 text-center space-y-3"
    >
      <p class="text-sm text-muted-foreground">You have not saved any recipes yet.</p>
      <AppButton size="sm" variant="primary" @click="router.push('/explore')">Discover Recipes</AppButton>
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      <div v-for="rec in favorites" :key="rec.id" class="space-y-2">
        <RecipeCard
          :recipe="rec"
          :author-name="rec.author?.name ?? 'Chef'"
          :category-name="rec.category?.name ?? 'General'"
          :rating="rec.reviewCount ? rec.averageRating.toFixed(1) : 'New'"
          @select="(id) => router.push(`/recipes/${id}`)"
        />
        <AppButton size="sm" variant="outline" class="w-full" @click="unsave(rec.id)">
          <BookmarkMinus class="w-3.5 h-3.5" />
          <span>Remove Bookmark</span>
        </AppButton>
      </div>
    </div>
  </section>
</template>
