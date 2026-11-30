<script setup lang="ts">
interface Props {
  active?: boolean
  label?: string
  size?: 'sm' | 'md'
}

withDefaults(defineProps<Props>(), {
  active: false,
  label: 'Action',
  size: 'md',
})
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :title="label"
    :class="[
      size === 'sm' ? 'w-8 h-8' : 'w-10 h-10',
      active
        ? 'bg-primary text-primary-foreground border-primary'
        : 'bg-card text-foreground border-border hover:bg-accent',
    ]"
    class="inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0"
  >
    <slot />
  </button>
</template>
