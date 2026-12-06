<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { Plus, Trash2, X } from 'lucide-vue-next'
import type {
  Category,
  CleanRecipeView,
  CreateRecipePayload,
  Difficulty,
  Tag,
} from '@/api/types'
import AppButton from '../button/AppButton.vue'

interface Props {
  visible: boolean
  categories: Category[]
  tags?: Tag[]
  initialRecipe?: CleanRecipeView | null
  submitting?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  tags: () => [],
  initialRecipe: null,
  submitting: false,
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submit', payload: CreateRecipePayload): void
}>()

const form = reactive({
  title: '',
  description: '',
  imageUrl: '',
  categoryId: '',
  difficulty: 'EASY' as Difficulty,
  cookingTimeMinutes: 30,
  ingredients: [{ name: '', quantity: 1, unit: 'tbsp' }],
  steps: [''],
  tagIds: [] as string[],
})

const error = ref('')

function syncFormFromProps() {
  error.value = ''
  if (props.initialRecipe) {
    form.title = props.initialRecipe.title
    form.description = props.initialRecipe.description ?? ''
    form.imageUrl = props.initialRecipe.imageUrl ?? ''
    form.categoryId = props.initialRecipe.categoryId
    form.difficulty = props.initialRecipe.difficulty
    form.cookingTimeMinutes = props.initialRecipe.cookingTimeMinutes
    form.ingredients = props.initialRecipe.ingredients.length
      ? props.initialRecipe.ingredients.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          unit: i.unit,
        }))
      : [{ name: '', quantity: 1, unit: 'tbsp' }]
    form.steps = props.initialRecipe.steps.length
      ? [...props.initialRecipe.steps]
          .sort((a, b) => a.stepNumber - b.stepNumber)
          .map((s) => s.instruction)
      : ['']
    form.tagIds = props.initialRecipe.tags.map((t) => t.id)
    return
  }

  form.title = ''
  form.description = ''
  form.imageUrl = ''
  form.categoryId = props.categories[0]?.id ?? ''
  form.difficulty = 'EASY'
  form.cookingTimeMinutes = 30
  form.ingredients = [{ name: '', quantity: 1, unit: 'tbsp' }]
  form.steps = ['']
  form.tagIds = []
}

watch(
  () => [props.visible, props.initialRecipe, props.categories] as const,
  ([visible]) => {
    if (visible) {
      syncFormFromProps()
    }
  },
  { immediate: true },
)

function toggleTag(tagId: string) {
  if (form.tagIds.includes(tagId)) {
    form.tagIds = form.tagIds.filter((id) => id !== tagId)
  } else {
    form.tagIds = [...form.tagIds, tagId]
  }
}

function handleSubmit() {
  const validIngs = form.ingredients
    .filter((i) => i.name.trim())
    .map((i) => ({
      name: i.name.trim(),
      quantity: Number(i.quantity) > 0 ? Number(i.quantity) : 1,
      unit: i.unit.trim() || 'g',
    }))
  const validSteps = form.steps.map((s) => s.trim()).filter(Boolean)

  if (!form.title.trim()) {
    error.value = 'Recipe title is required.'
    return
  }
  if (!form.categoryId) {
    error.value = 'Please select a category.'
    return
  }
  if (!validIngs.length) {
    error.value = 'Add at least one ingredient.'
    return
  }
  if (!validSteps.length) {
    error.value = 'Add at least one instruction step.'
    return
  }

  error.value = ''
  emit('submit', {
    title: form.title.trim(),
    description: form.description.trim() || null,
    imageUrl: form.imageUrl.trim() || null,
    categoryId: form.categoryId,
    difficulty: form.difficulty,
    cookingTimeMinutes: Math.max(1, Math.min(1440, Number(form.cookingTimeMinutes) || 20)),
    ingredients: validIngs,
    steps: validSteps.map((instruction, idx) => ({ stepNumber: idx + 1, instruction })),
    tagIds: form.tagIds,
  })
}
</script>

<template>
  <div
    v-if="visible"
    class="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
  >
    <div class="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border bg-card p-6 space-y-4 shadow-xl">
      <div class="flex items-center justify-between border-b border-border pb-3">
        <h2 class="text-lg font-bold text-foreground">
          {{ initialRecipe ? 'Edit Recipe' : 'Create Recipe' }}
        </h2>
        <button type="button" @click="$emit('close')" aria-label="Close" class="p-1 text-muted-foreground hover:text-foreground cursor-pointer">
          <X class="w-5 h-5" />
        </button>
      </div>

      <form @submit.prevent="handleSubmit" class="space-y-3 text-sm">
        <div>
          <label class="block text-xs font-semibold mb-1">Title *</label>
          <input v-model="form.title" type="text" placeholder="e.g. Coconut Fish Amok" class="w-full px-3 py-2 text-xs rounded-lg border border-input bg-background" />
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1">Description</label>
          <textarea v-model="form.description" rows="2" placeholder="Short dish overview..." class="w-full px-3 py-2 text-xs rounded-lg border border-input bg-background" />
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1">Image URL (optional)</label>
          <input v-model="form.imageUrl" type="url" placeholder="https://images.unsplash.com/..." class="w-full px-3 py-2 text-xs rounded-lg border border-input bg-background" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label class="block text-xs font-semibold mb-1">Category</label>
            <select v-model="form.categoryId" class="w-full px-2.5 py-2 text-xs rounded-lg border border-input bg-background">
              <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Difficulty</label>
            <select v-model="form.difficulty" class="w-full px-2.5 py-2 text-xs rounded-lg border border-input bg-background">
              <option value="EASY">EASY</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HARD">HARD</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Cook Time (mins)</label>
            <input v-model.number="form.cookingTimeMinutes" type="number" min="1" max="1440" class="w-full px-2.5 py-2 text-xs rounded-lg border border-input bg-background" />
          </div>
        </div>

        <!-- Dietary Tags -->
        <div v-if="tags.length > 0" class="space-y-1.5">
          <label class="block text-xs font-semibold">Tags</label>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="tag in tags"
              :key="tag.id"
              type="button"
              @click="toggleTag(tag.id)"
              :class="
                form.tagIds.includes(tag.id)
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-background text-foreground border-input hover:bg-muted'
              "
              class="px-2.5 py-1 text-[11px] font-medium rounded-full border transition-colors cursor-pointer"
            >
              #{{ tag.name }}
            </button>
          </div>
        </div>

        <!-- Ingredients 1:N -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <label class="text-xs font-semibold">Ingredients *</label>
            <button type="button" @click="form.ingredients.push({ name: '', quantity: 1, unit: 'g' })" class="text-xs text-primary hover:underline inline-flex items-center gap-1 cursor-pointer">
              <Plus class="w-3 h-3" /> Add
            </button>
          </div>
          <div v-for="(ing, idx) in form.ingredients" :key="idx" class="flex gap-1.5">
            <input v-model="ing.name" type="text" placeholder="Ingredient" class="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-input bg-background" />
            <input v-model.number="ing.quantity" type="number" step="0.5" min="0.1" class="w-16 px-2 py-1.5 text-xs rounded-lg border border-input bg-background" />
            <input v-model="ing.unit" type="text" placeholder="unit" class="w-16 px-2 py-1.5 text-xs rounded-lg border border-input bg-background" />
            <button v-if="form.ingredients.length > 1" type="button" @click="form.ingredients.splice(idx, 1)" class="p-1.5 text-muted-foreground hover:text-destructive cursor-pointer">
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <!-- Steps 1:N -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <label class="text-xs font-semibold">Steps *</label>
            <button type="button" @click="form.steps.push('')" class="text-xs text-primary hover:underline inline-flex items-center gap-1 cursor-pointer">
              <Plus class="w-3 h-3" /> Add
            </button>
          </div>
          <div v-for="(_, idx) in form.steps" :key="idx" class="flex gap-1.5 items-center">
            <span class="text-xs font-bold text-muted-foreground w-5">{{ idx + 1 }}.</span>
            <input v-model="form.steps[idx]" type="text" placeholder="Instruction step..." class="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-input bg-background" />
            <button v-if="form.steps.length > 1" type="button" @click="form.steps.splice(idx, 1)" class="p-1.5 text-muted-foreground hover:text-destructive cursor-pointer">
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <p v-if="error" class="text-xs text-destructive font-medium">{{ error }}</p>

        <div class="flex justify-end gap-2 pt-2 border-t border-border">
          <AppButton type="button" variant="outline" size="sm" @click="$emit('close')">Cancel</AppButton>
          <AppButton type="submit" variant="primary" size="sm" :disabled="submitting">
            {{ submitting ? 'Saving...' : initialRecipe ? 'Update Recipe' : 'Publish Recipe' }}
          </AppButton>
        </div>
      </form>
    </div>
  </div>
</template>
