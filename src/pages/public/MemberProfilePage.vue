<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChefHat, UserCheck, UserPlus, Users } from 'lucide-vue-next'
import type { ChefProfile, CleanRecipeView, FollowEntry } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import RecipeCard from '@/components/ui/card/RecipeCard.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const route = useRoute()
const router = useRouter()
const { user, role } = useAuthSession()
const { notifyClientError, notifySuccess } = useNotification()

const loading = ref(true)
const profile = ref<ChefProfile | null>(null)
const followers = ref<FollowEntry[]>([])
const following = ref<FollowEntry[]>([])
const recipes = ref<CleanRecipeView[]>([])

const chefId = computed(() => String(route.params.id ?? ''))
const isOwnProfile = computed(() => user.value?.id === chefId.value)
const isFollowingChef = computed(() =>
  Boolean(user.value && followers.value.some((f) => f.followerId === user.value?.id)),
)

async function loadChef(force = false) {
  if (!chefId.value) return
  loading.value = true
  try {
    const data = await recipeRequests.getChefWorkspace(chefId.value, force)
    profile.value = data.profile
    followers.value = data.followers
    following.value = data.following
    recipes.value = data.recipes.items
  } catch (error) {
    profile.value = null
    notifyClientError(extractApiErrorMessage(error, 'Failed to load chef profile.'))
  } finally {
    loading.value = false
  }
}

async function handleToggleFollow() {
  if (role.value === 'PUBLIC') {
    void router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  try {
    const res = await recipeRequests.toggleFollowChef(chefId.value)
    notifySuccess(res.following ? 'Following chef.' : 'Unfollowed chef.')
    await loadChef(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

watch(
  () => chefId.value,
  () => {
    void loadChef(true)
  },
)

onMounted(() => {
  void loadChef()
})
</script>

<template>
  <section class="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
    <div v-if="loading" class="h-44 rounded-2xl border border-border bg-card animate-pulse" />

    <template v-else-if="profile">
      <div class="rounded-2xl border border-border bg-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <div class="w-16 h-16 rounded-2xl bg-secondary border border-border flex items-center justify-center">
            <ChefHat class="w-8 h-8 text-primary" />
          </div>
          <div class="space-y-1">
            <div class="flex items-center gap-2">
              <h1 class="text-xl sm:text-2xl font-extrabold text-foreground">{{ profile.name }}</h1>
              <span class="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-primary/15 text-primary border border-primary/30">
                {{ profile.role }}
              </span>
            </div>
            <div class="flex flex-wrap gap-4 text-xs text-muted-foreground">
              <span><strong>{{ profile.recipeCount }}</strong> published recipes</span>
              <span><strong>{{ profile.followerCount }}</strong> followers</span>
              <span><strong>{{ profile.followingCount }}</strong> following</span>
            </div>
          </div>
        </div>

        <AppButton
          v-if="!isOwnProfile"
          size="sm"
          :variant="isFollowingChef ? 'primary' : 'outline'"
          @click="handleToggleFollow"
        >
          <component :is="isFollowingChef ? UserCheck : UserPlus" class="w-4 h-4" />
          <span>{{ isFollowingChef ? 'Following' : 'Follow Chef' }}</span>
        </AppButton>
      </div>

      <!-- Followers & Following Summary -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="rounded-xl border border-border bg-card p-4 space-y-2">
          <h2 class="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Users class="w-3.5 h-3.5" /> Followers ({{ followers.length }})
          </h2>
          <p v-if="!followers.length" class="text-xs text-muted-foreground">No followers yet.</p>
          <div v-else class="flex flex-wrap gap-1.5">
            <button
              v-for="item in followers"
              :key="item.followerId"
              type="button"
              @click="router.push(`/chefs/${item.followerId}`)"
              class="px-2.5 py-1 text-xs rounded-full bg-muted hover:bg-secondary cursor-pointer"
            >
              {{ item.follower?.name ?? 'User' }}
            </button>
          </div>
        </div>

        <div class="rounded-xl border border-border bg-card p-4 space-y-2">
          <h2 class="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Users class="w-3.5 h-3.5" /> Following ({{ following.length }})
          </h2>
          <p v-if="!following.length" class="text-xs text-muted-foreground">Not following anyone yet.</p>
          <div v-else class="flex flex-wrap gap-1.5">
            <button
              v-for="item in following"
              :key="item.followingId"
              type="button"
              @click="router.push(`/chefs/${item.followingId}`)"
              class="px-2.5 py-1 text-xs rounded-full bg-muted hover:bg-secondary cursor-pointer"
            >
              {{ item.following?.name ?? 'User' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Authored Recipes -->
      <div class="space-y-3">
        <h2 class="text-base font-bold text-foreground">Published Recipes by {{ profile.name }}</h2>
        <div v-if="!recipes.length" class="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
          No published recipes found for this chef.
        </div>
        <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <RecipeCard
            v-for="rec in recipes"
            :key="rec.id"
            :recipe="rec"
            :author-name="rec.author?.name ?? profile.name"
            :category-name="rec.category?.name ?? 'General'"
            :rating="rec.reviewCount ? rec.averageRating.toFixed(1) : 'New'"
            @select="(id) => router.push(`/recipes/${id}`)"
          />
        </div>
      </div>
    </template>
  </section>
</template>
