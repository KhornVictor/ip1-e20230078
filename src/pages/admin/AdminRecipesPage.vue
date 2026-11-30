<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Trash2 } from 'lucide-vue-next'
import type {
  Category,
  CleanRecipeView,
  PaginationMeta,
  RecipeStatus,
  Tag,
} from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import DataTable, { type TableColumn } from '@/components/ui/table/DataTable.vue'
import { useNotification } from '@/composables/useNotification'
import { adminRequests } from '@/requests/admin.requests'
import { recipeRequests } from '@/requests/recipe.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const router = useRouter()
const { notifyClientError, notifySuccess } = useNotification()

const recipes = ref<CleanRecipeView[]>([])
const categories = ref<Category[]>([])
const tags = ref<Tag[]>([])
const newCategoryName = ref('')
const newTagName = ref('')
const statusFilter = ref<'' | RecipeStatus>('')
const page = ref(1)
const meta = ref<PaginationMeta>({
  totalItems: 0,
  page: 1,
  limit: 12,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
})

const columns: TableColumn[] = [
  { key: 'title', label: 'Recipe Title' },
  { key: 'author', label: 'Chef' },
  { key: 'category', label: 'Category' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Moderation' },
]

async function loadAll(force = false) {
  try {
    const [tax, list] = await Promise.all([
      recipeRequests.listTaxonomy(force),
      adminRequests.listRecipes(
        {
          status: statusFilter.value || undefined,
          page: page.value,
          limit: 12,
        },
        force,
      ),
    ])
    categories.value = tax.categories
    tags.value = tax.tags
    recipes.value = list.items
    meta.value = list.meta
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to load admin catalog.'))
  }
}

async function toggleStatus(id: string, current: RecipeStatus) {
  const next: RecipeStatus = current === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED'
  try {
    await adminRequests.setRecipeStatus(id, next)
    notifySuccess(`Recipe set to ${next}.`)
    await loadAll(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function removeRecipe(id: string) {
  try {
    await adminRequests.deleteRecipe(id)
    notifySuccess('Recipe permanently deleted.')
    await loadAll(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function addCategory() {
  if (!newCategoryName.value.trim()) return
  try {
    await adminRequests.createCategory({ name: newCategoryName.value.trim() })
    newCategoryName.value = ''
    notifySuccess('Category created.')
    await loadAll(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function removeCategory(id: string) {
  try {
    await adminRequests.deleteCategory(id)
    notifySuccess('Category deleted.')
    await loadAll(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function addTag() {
  if (!newTagName.value.trim()) return
  try {
    await adminRequests.createTag(newTagName.value.trim())
    newTagName.value = ''
    notifySuccess('Tag created.')
    await loadAll(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

async function removeTag(id: string) {
  try {
    await adminRequests.deleteTag(id)
    notifySuccess('Tag deleted.')
    await loadAll(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  }
}

onMounted(() => {
  void loadAll()
})
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
    <!-- Filter Header -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 text-xs">
        <span class="font-semibold text-muted-foreground">Filter Status:</span>
        <select
          v-model="statusFilter"
          @change="page = 1; loadAll(true)"
          class="px-2.5 py-1 rounded-lg border border-input bg-card"
        >
          <option value="">All (Published + Hidden)</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="HIDDEN">HIDDEN</option>
        </select>
      </div>
      <span class="text-xs text-muted-foreground">Total in PostgreSQL: {{ meta.totalItems }} recipes</span>
    </div>

    <!-- Food Table -->
    <DataTable
      title="Food / Recipes Table (/api/v1/admin/recipes)"
      :columns="columns"
      :rows="recipes as unknown as Record<string, unknown>[]"
    >
      <template #cell="{ row, colKey }">
        <template v-if="colKey === 'title'">
          <button
            type="button"
            @click="router.push(`/recipes/${String(row.id)}`)"
            class="text-left font-semibold text-primary hover:underline cursor-pointer"
          >
            {{ row.title }}
          </button>
        </template>
        <template v-else-if="colKey === 'author'">
          {{ (row.author as { name?: string } | null)?.name ?? 'Chef' }}
        </template>
        <template v-else-if="colKey === 'category'">
          {{ (row.category as { name?: string } | null)?.name ?? 'General' }}
        </template>
        <template v-else-if="colKey === 'status'">
          <span
            :class="row.status === 'HIDDEN' ? 'bg-destructive/15 text-destructive' : 'bg-secondary text-secondary-foreground'"
            class="px-2 py-0.5 rounded-full text-[11px] font-bold"
          >
            {{ row.status }}
          </span>
        </template>
        <template v-else-if="colKey === 'actions'">
          <div class="flex items-center gap-1.5">
            <AppButton size="sm" variant="outline" @click="toggleStatus(String(row.id), row.status as RecipeStatus)">
              {{ row.status === 'PUBLISHED' ? 'Hide' : 'Publish' }}
            </AppButton>
            <AppButton size="sm" variant="danger" @click="removeRecipe(String(row.id))">
              <Trash2 class="w-3.5 h-3.5" />
            </AppButton>
          </div>
        </template>
      </template>
    </DataTable>

    <div v-if="meta.totalPages > 1" class="flex items-center justify-center gap-2">
      <AppButton size="sm" :disabled="!meta.hasPrev" @click="page--; loadAll()">Prev</AppButton>
      <span class="text-xs text-muted-foreground">Page {{ meta.page }} / {{ meta.totalPages }}</span>
      <AppButton size="sm" :disabled="!meta.hasNext" @click="page++; loadAll()">Next</AppButton>
    </div>

    <!-- Categories & Tags Manager -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div class="rounded-2xl border border-border bg-card p-5 space-y-3">
        <h2 class="text-sm font-bold text-foreground">Categories (`/api/v1/admin/categories`)</h2>
        <form @submit.prevent="addCategory" class="flex gap-2">
          <input v-model="newCategoryName" type="text" placeholder="New category name..." class="flex-1 px-3 py-1.5 text-xs rounded-lg border border-input bg-background" />
          <AppButton type="submit" size="sm" variant="primary"><Plus class="w-3.5 h-3.5" /> Add</AppButton>
        </form>
        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="cat in categories"
            :key="cat.id"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted text-xs"
          >
            <span>{{ cat.name }}</span>
            <button type="button" @click="removeCategory(cat.id)" class="text-muted-foreground hover:text-destructive cursor-pointer">×</button>
          </span>
        </div>
      </div>

      <div class="rounded-2xl border border-border bg-card p-5 space-y-3">
        <h2 class="text-sm font-bold text-foreground">Dietary Tags (`/api/v1/admin/tags`)</h2>
        <form @submit.prevent="addTag" class="flex gap-2">
          <input v-model="newTagName" type="text" placeholder="New tag name..." class="flex-1 px-3 py-1.5 text-xs rounded-lg border border-input bg-background" />
          <AppButton type="submit" size="sm" variant="primary"><Plus class="w-3.5 h-3.5" /> Add</AppButton>
        </form>
        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="tag in tags"
            :key="tag.id"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted text-xs"
          >
            <span>#{{ tag.name }}</span>
            <button type="button" @click="removeTag(tag.id)" class="text-muted-foreground hover:text-destructive cursor-pointer">×</button>
          </span>
        </div>
      </div>
    </div>
  </section>
</template>
