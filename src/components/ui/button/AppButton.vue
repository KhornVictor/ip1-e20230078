<script setup lang="ts">
import { computed } from 'vue'

interface Props {
  variant?: 'primary' | 'outline' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  active?: boolean
  type?: 'button' | 'submit'
  disabled?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'outline',
  size: 'md',
  active: false,
  type: 'button',
  disabled: false,
})

const classes = computed(() => {
  const sizes = props.size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
  if (props.active || props.variant === 'primary') {
    return `${sizes} bg-primary text-primary-foreground border border-primary hover:bg-primary-hover`
  }
  if (props.variant === 'secondary') {
    return `${sizes} bg-secondary text-secondary-foreground border border-border hover:bg-accent`
  }
  if (props.variant === 'danger') {
    return `${sizes} bg-destructive text-destructive-foreground border border-destructive hover:opacity-90`
  }
  if (props.variant === 'ghost') {
    return `${sizes} bg-transparent text-foreground border border-transparent hover:bg-muted`
  }
  return `${sizes} bg-card text-foreground border border-input hover:bg-accent hover:text-accent-foreground`
})
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    :class="classes"
    class="inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
  >
    <slot />
  </button>
</template>
