<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { User } from 'lucide-vue-next'
import { resolveMediaUrl } from '@/services/urls'

interface Props {
  src?: string | null
  name?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full'
  shape?: 'circle' | 'rounded'
  variant?: 'default' | 'matcha' | 'inverse'
  alt?: string
}

const props = withDefaults(defineProps<Props>(), {
  src: null,
  name: '',
  size: 'sm',
  shape: 'circle',
  variant: 'default',
  alt: '',
})

const imgFailed = ref(false)

const resolvedSrc = computed(() => resolveMediaUrl(props.src))

watch(
  () => props.src,
  () => {
    imgFailed.value = false
  },
)

const initials = computed(() => {
  const words = (props.name ?? '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return `${words[0]![0] ?? ''}${words[words.length - 1]![0] ?? ''}`.toUpperCase()
})

const sizeClasses: Record<NonNullable<Props['size']>, string> = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
  xl: 'w-16 h-16 text-lg',
  full: 'w-full h-full text-xs',
}

const iconSizeClasses: Record<NonNullable<Props['size']>, string> = {
  xs: 'w-3 h-3',
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-5 h-5',
  xl: 'w-7 h-7',
  full: 'w-1/2 h-1/2',
}

const shapeClasses = computed(() => {
  if (props.shape === 'circle') return 'rounded-full'
  return props.size === 'xl' ? 'rounded-2xl' : 'rounded-xl'
})

const variantClasses: Record<NonNullable<Props['variant']>, string> = {
  default: 'bg-secondary text-secondary-foreground border border-border/80',
  matcha: 'bg-primary text-primary-foreground border border-primary/40',
  inverse: 'bg-primary-foreground/15 text-primary-foreground border border-primary-foreground/25',
}
</script>

<template>
  <span
    :class="[
      sizeClasses[size],
      shapeClasses,
      variantClasses[variant],
      'inline-flex items-center justify-center shrink-0 overflow-hidden font-bold select-none',
    ]"
  >
    <img
      v-if="resolvedSrc && !imgFailed"
      :src="resolvedSrc"
      :alt="alt || (name ? `${name} avatar` : 'User avatar')"
      @error="imgFailed = true"
      class="w-full h-full object-cover"
    />
    <span v-else-if="initials" class="leading-none tracking-tight">{{ initials }}</span>
    <User v-else :class="iconSizeClasses[size]" />
  </span>
</template>
