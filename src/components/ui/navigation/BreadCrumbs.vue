<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next'

export interface CrumbItem {
  label: string
  value?: string
}

defineProps<{ items: CrumbItem[] }>()
defineEmits<{ (e: 'navigate', value: string): void }>()
</script>

<template>
  <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
    <template v-for="(item, idx) in items" :key="item.label + idx">
      <ChevronRight v-if="idx > 0" class="w-3.5 h-3.5 opacity-60" />
      <button
        v-if="item.value && idx < items.length - 1"
        type="button"
        @click="$emit('navigate', item.value)"
        class="text-primary hover:underline cursor-pointer font-medium"
      >
        {{ item.label }}
      </button>
      <span v-else class="text-foreground font-semibold truncate max-w-xs">
        {{ item.label }}
      </span>
    </template>
  </nav>
</template>
