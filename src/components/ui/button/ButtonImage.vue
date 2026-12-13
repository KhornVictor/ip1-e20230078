<script setup lang="ts">
interface Props {
  active?: boolean
  label?: string
  size?: 'sm' | 'md' | 'lg'
  shape?: 'circle' | 'rounded' | 'square'
}

withDefaults(defineProps<Props>(), {
  active: false,
  label: 'Action',
  size: 'md',
  shape: 'circle',
})

const sizeClasses: Record<NonNullable<Props['size']>, string> = {
  sm: 'w-7 h-7',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
}

const shapeClasses: Record<NonNullable<Props['shape']>, string> = {
  circle: 'rounded-full',
  rounded: 'rounded-lg',
  square: 'rounded-none',
}
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :title="label"
    :class="[
      sizeClasses[size],
      shapeClasses[shape],
      active
        ? 'bg-primary text-primary-foreground ring-2 ring-primary ring-offset-1 ring-offset-background'
        : 'bg-card text-foreground ring-1 ring-border hover:bg-accent hover:ring-primary/50',
    ]"
    class="inline-flex items-center justify-center p-0 overflow-hidden transition-all cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring *:w-full! *:h-full! *:rounded-[inherit]! *:border-0! [&>img]:object-cover"
  >
    <slot />
  </button>
</template>
