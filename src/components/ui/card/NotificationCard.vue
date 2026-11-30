<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  RefreshCw,
} from 'lucide-vue-next'

export type NotificationType = 'error' | 'warning' | 'info' | 'success'

interface Props {
  visible?: boolean
  type?: NotificationType
  title?: string
  message?: string
  dismissible?: boolean
  autoClose?: boolean
  duration?: number
  actionLabel?: string
  loadingAction?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  visible: true,
  type: 'error',
  title: '',
  message: '',
  dismissible: true,
  autoClose: false,
  duration: 5000,
  actionLabel: '',
  loadingAction: false,
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'action'): void
}>()

let timer: ReturnType<typeof setTimeout> | null = null

function startAutoCloseTimer() {
  clearTimer()
  if (props.autoClose && props.visible && props.duration > 0) {
    timer = setTimeout(() => {
      emit('close')
    }, props.duration)
  }
}

function clearTimer() {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      startAutoCloseTimer()
    } else {
      clearTimer()
    }
  },
  { immediate: true },
)

onMounted(() => {
  if (props.visible) {
    startAutoCloseTimer()
  }
})

onUnmounted(() => {
  clearTimer()
})

// Variant configuration: colors, icon, and badges
const config = computed(() => {
  switch (props.type) {
    case 'warning':
      return {
        icon: AlertTriangle,
        iconBg: 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400',
        border: 'border-l-4 border-l-amber-500 border-amber-200 dark:border-amber-800/80',
        bg: 'bg-amber-50/95 dark:bg-amber-950/90 text-amber-950 dark:text-amber-100',
        badge: 'bg-amber-200/80 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200',
        defaultTitle: 'Service Inconvenience',
        buttonClass:
          'text-amber-800 dark:text-amber-200 hover:bg-amber-200/50 dark:hover:bg-amber-900/50',
      }
    case 'info':
      return {
        icon: Info,
        iconBg: 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400',
        border: 'border-l-4 border-l-blue-500 border-blue-200 dark:border-blue-800/80',
        bg: 'bg-blue-50/95 dark:bg-blue-950/90 text-blue-950 dark:text-blue-100',
        badge: 'bg-blue-200/80 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200',
        defaultTitle: 'Notice',
        buttonClass:
          'text-blue-800 dark:text-blue-200 hover:bg-blue-200/50 dark:hover:bg-blue-900/50',
      }
    case 'success':
      return {
        icon: CheckCircle2,
        iconBg: 'bg-sage-100 dark:bg-sage-600/30 text-primary dark:text-primary-hover',
        border: 'border-l-4 border-l-primary border-border',
        bg: 'bg-sage-50/95 dark:bg-card text-foreground',
        badge: 'bg-sage-100 dark:bg-sage-900/60 text-primary-hover dark:text-sage-100',
        defaultTitle: 'Success',
        buttonClass: 'text-primary hover:bg-sage-100 dark:hover:bg-card/80',
      }
    case 'error':
    default:
      return {
        icon: AlertCircle,
        iconBg: 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400',
        border: 'border-l-4 border-l-rose-500 border-rose-200 dark:border-rose-800/80',
        bg: 'bg-rose-50/95 dark:bg-rose-950/90 text-rose-950 dark:text-rose-100',
        badge: 'bg-rose-200/80 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200',
        defaultTitle: 'Client Error',
        buttonClass:
          'text-rose-800 dark:text-rose-200 hover:bg-rose-200/50 dark:hover:bg-rose-900/50',
      }
  }
})
</script>

<template>
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="transform -translate-y-4 opacity-0 scale-95"
    enter-to-class="transform translate-y-0 opacity-100 scale-100"
    leave-active-class="transition duration-200 ease-in"
    leave-from-class="transform translate-y-0 opacity-100 scale-100"
    leave-to-class="transform -translate-y-2 opacity-0 scale-95"
  >
    <div
      v-if="visible"
      class="w-full max-w-md rounded-2xl border p-4 shadow-xl backdrop-blur-md transition-all select-none"
      :class="[config.bg, config.border]"
      role="alert"
    >
      <div class="flex items-start gap-3">
        <!-- Icon Badge -->
        <div
          class="shrink-0 p-2 rounded-xl flex items-center justify-center shadow-xs"
          :class="config.iconBg"
        >
          <component :is="config.icon" class="w-5 h-5" />
        </div>

        <!-- Notification Content -->
        <div class="flex-1 min-w-0 pt-0.5">
          <div class="flex items-center gap-2 mb-1">
            <h4 class="text-sm font-bold tracking-tight">
              {{ title || config.defaultTitle }}
            </h4>
            <span
              class="text-[10px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-full"
              :class="config.badge"
            >
              {{ type }}
            </span>
          </div>

          <p class="text-xs leading-relaxed opacity-90 wrap-break-word">
            {{ message }}
          </p>

          <!-- Optional Action Button (e.g. Retry, Try Again) -->
          <div v-if="actionLabel" class="mt-3 flex items-center gap-2">
            <button
              type="button"
              @click="emit('action')"
              :disabled="loadingAction"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs border border-current/20 transition-all cursor-pointer disabled:opacity-50"
              :class="config.buttonClass"
            >
              <RefreshCw
                v-if="loadingAction"
                class="w-3.5 h-3.5 animate-spin"
              />
              <span>{{ actionLabel }}</span>
            </button>
          </div>
        </div>

        <!-- Close / Dismiss Button -->
        <button
          v-if="dismissible"
          type="button"
          @click="emit('close')"
          class="shrink-0 -mr-1 -mt-1 p-1.5 rounded-lg opacity-60 hover:opacity-100 transition-colors focus:outline-none cursor-pointer"
          aria-label="Dismiss notification"
        >
          <X class="w-4 h-4" />
        </button>
      </div>
    </div>
  </Transition>
</template>
