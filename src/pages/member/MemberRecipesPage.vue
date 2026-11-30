<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import type {
  Category,
  CleanRecipeView,
  CreateRecipePayload,
  PaginationMeta,
  Tag,
} from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import RecipeCard from '@/components/ui/card/RecipeCard.vue'
import RecipeFormModal from '@/components/ui/recipe/RecipeFormModal.vue'
import { useNotification } from '@/composables/useNotification'
import { recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const router = useRouter()
const { notifyClientError, notifySuccess } = useNotification()

const loading = ref(true)
const saving = ref(false)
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
const page = ref(1)
const modalVisible = ref(false)
const editingRecipe = ref<CleanRecipeView | null>(null)

async function loadWorkspace(force = false) {
  loading.value = true
  try {
    const [tax, res] = await Promise.all([
      recipeRequests.listTaxonomy(),
      recipeRequests.listMemberRecipes({ page: page.value, limit: 9 }, force),
    ])
    categories.value = tax.categories
    tags.value = tax.tags
    recipes.value = res.items
    meta.value = res.meta
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to load your recipes.'))
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editingRecipe.value = null
  modalVisible.value = true
}

function openEdit(recipe: CleanRecipeView) {
  editingRecipe.value = recipe
  modalVisible.value = true
}

async function handleSubmit(payload: CreateRecipePayload) {
  saving.value = true
  try {
    if (editingRecipe.value) {
      await recipeRequests.updateMemberRecipe(editingRecipe.value.id, payload)
      notifySuccess(`Updated "${payload.title}".`)
    } else {
      await recipeRequests.createMemberRecipe(payload)
      notifySuccess(`Published "${payload.title}" to CookShare!`)
    }
    modalVisible.value = false
    await loadWorkspace(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    saving.value = false
  }
}

async function handleDelete(recipe: CleanRecipeView) {
  try {
    await recipeRequests.deleteMemberRecipe(recipe.id)
    notifySuccess(`Deleted "${recipe.title}".`)
    await loadWorkspace(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

onMounted(() => {
  void loadWorkspace()
})
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold text-foreground">Member Recipe Studio</h1>
        <p class="text-xs text-muted-foreground">Create, edit, and delete your authored recipes (`/api/v1/member/recipes`).</p>
      </div>
      <AppButton size="sm" variant="primary" @click="openCreate">
        <Plus class="w-4 h-4" />
        <span>New Recipe</span>
      </AppButton>
    </div>

    <div v-if="loading" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      <div v-for="n in 3" :key="n" class="h-60 rounded-xl border border-border bg-card animate-pulse" />
    </div>

    <div
      v-else-if="!recipes.length"
      class="rounded-xl border border-border bg-card p-10 text-center space-y-3"
    >
      <p class="text-sm text-muted-foreground">You haven't published any recipes yet.</p>
      <AppButton size="sm" variant="primary" @click="openCreate">Create Your First Recipe</AppButton>
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      <div v-for="rec in recipes" :key="rec.id" class="space-y-2">
        <RecipeCard
          :recipe="rec"
          :author-name="rec.author?.name ?? 'You'"
          :category-name="rec.category?.name ?? 'General'"
          :rating="rec.reviewCount ? rec.averageRating.toFixed(1) : 'New'"
          @select="(id) => router.push(`/recipes/${id}`)"
        />
        <div class="grid grid-cols-2 gap-2">
          <AppButton size="sm" variant="outline" @click="openEdit(rec)">
            <Pencil class="w-3.5 h-3.5" />
            <span>Edit</span>
          </AppButton>
          <AppButton size="sm" variant="danger" @click="handleDelete(rec)">
            <Trash2 class="w-3.5 h-3.5" />
            <span>Delete</span>
          </AppButton>
        </div>
      </div>
    </div>

    <div v-if="meta.totalPages > 1" class="flex items-center justify-center gap-2">
      <AppButton size="sm" :disabled="!meta.hasPrev" @click="page--; loadWorkspace()">Prev</AppButton>
      <span class="text-xs text-muted-foreground">Page {{ meta.page }} / {{ meta.totalPages }}</span>
      <AppButton size="sm" :disabled="!meta.hasNext" @click="page++; loadWorkspace()">Next</AppButton>
    </div>

    <RecipeFormModal
      :visible="modalVisible"
      :categories="categories"
      :tags="tags"
      :initial-recipe="editingRecipe"
      :submitting="saving"
      @close="modalVisible = false"
      @submit="handleSubmit"
    />
  </section>
</template>
