<script setup lang="ts">
import { ref, watch } from 'vue'
import { Clock, User, Star, Utensils } from 'lucide-vue-next'
import type { CleanRecipeView } from '@/api/types'
import type { Recipe } from '@/assets/data/mockData'

interface Props {
  recipe: CleanRecipeView | Recipe
  authorName: string
  categoryName: string
  rating: string
}

const props = defineProps<Props>()
defineEmits<{ (e: 'select', recipeId: string): void }>()

const imgFailed = ref(false)

watch(
  () => props.recipe.imageUrl,
  () => {
    imgFailed.value = false
  },
)
</script>

<template>
  <article
    tabindex="0"
    @click="$emit('select', recipe.id)"
    @keydown.enter="$emit('select', recipe.id)"
    class="group rounded-xl border border-border bg-card overflow-hidden flex flex-col justify-between cursor-pointer hover:border-primary/70 hover:-translate-y-1.5 hover:shadow-lg active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all duration-300 ease-out motion-reduce:transform-none"
  >
    <div>
      <!-- Thumbnail -->
      <div class="aspect-16/10 w-full bg-muted overflow-hidden relative flex items-center justify-center">
        <img
          v-if="recipe.imageUrl?.trim() && !imgFailed"
          :src="recipe.imageUrl.trim()"
          :alt="recipe.title"
          @error="imgFailed = true"
          class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
        />
        <div v-else class="flex flex-col items-center gap-1 text-muted-foreground">
          <Utensils class="w-7 h-7 opacity-50 transition-transform duration-300 group-hover:scale-110" />
          <span class="text-[11px]">{{ categoryName }}</span>
        </div>
        <div class="pointer-events-none absolute inset-0 bg-linear-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        <span
          v-if="recipe.status === 'HIDDEN'"
          class="absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold rounded bg-destructive text-destructive-foreground"
        >
          HIDDEN
        </span>
      </div>

      <!-- Card Body -->
      <div class="p-4 space-y-2">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span class="inline-flex items-center gap-1">
            <Clock class="w-3.5 h-3.5" />
            {{ recipe.cookingTimeMinutes ?? 0 }} mins
          </span>
          <span class="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-[10px] font-semibold">
            {{ recipe.difficulty }}
          </span>
        </div>

        <h3 class="text-base font-bold text-card-foreground group-hover:text-primary transition-colors line-clamp-1">
          {{ recipe.title?.trim() || 'Untitled Recipe' }}
        </h3>

        <p class="text-xs text-muted-foreground line-clamp-2 leading-relaxed min-h-[2.45rem]">
          {{ recipe.description?.trim() || 'Homemade recipe shared by the CookShare community.' }}
        </p>
      </div>
    </div>

    <!-- Card Footer -->
    <div class="px-4 py-2.5 border-t border-border bg-muted/40 flex items-center justify-between text-xs">
      <span class="inline-flex items-center gap-1.5 text-foreground font-medium truncate">
        <User class="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <span class="truncate">{{ authorName }}</span>
      </span>
      <span class="inline-flex items-center gap-1 font-semibold text-foreground shrink-0">
        <Star class="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
        {{ rating }}
      </span>
    </div>
  </article>
</template>
