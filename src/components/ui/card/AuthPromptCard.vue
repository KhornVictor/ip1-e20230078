<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { ChefHat, LogIn, UserPlus, X } from 'lucide-vue-next'
import AppButton from '@/components/ui/button/AppButton.vue'

interface Props {
  visible: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'login'): void
  (e: 'register'): void
  (e: 'close'): void
}>()

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.visible) {
    emit('close')
  }
}

onMounted(() => {
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', handleDocumentKeydown)
  }
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('keydown', handleDocumentKeydown)
  }
})
</script>

<template>
  <div class="fixed bottom-5 inset-x-0 z-40 px-4 pointer-events-none flex justify-center">
    <Transition name="auth-popup">
      <div
        v-if="visible"
        role="region"
        aria-label="Account sign in prompt"
        class="pointer-events-auto w-full max-w-xl rounded-2xl border border-border/90 bg-card/95 backdrop-blur-md shadow-xl shadow-black/15 px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div class="flex items-start sm:items-center gap-3 min-w-0">
          <div
            class="w-9 h-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0"
          >
            <ChefHat class="w-4.5 h-4.5" />
          </div>
          <div class="min-w-0">
            <p class="text-xs sm:text-sm font-bold text-foreground leading-snug">
              Join CookShare to unlock everything
            </p>
            <p class="text-[11px] sm:text-xs text-muted-foreground leading-snug">
              Login or create an account to save recipes, comment, and share your own dishes.
            </p>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2 shrink-0">
          <AppButton
            size="sm"
            variant="outline"
            class="transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
            @click="$emit('login')"
          >
            <LogIn class="w-3.5 h-3.5" />
            <span>Login</span>
          </AppButton>
          <AppButton
            size="sm"
            variant="primary"
            class="transition-all duration-200 hover:-translate-y-0.5 active:scale-95 shadow-xs"
            @click="$emit('register')"
          >
            <UserPlus class="w-3.5 h-3.5" />
            <span>Register</span>
          </AppButton>
          <button
            type="button"
            aria-label="Dismiss sign in prompt"
            title="Dismiss"
            @click="$emit('close')"
            class="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.auth-popup-enter-active {
  transition:
    opacity 280ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
}

.auth-popup-leave-active {
  transition:
    opacity 180ms ease-in,
    transform 200ms ease-in;
}

.auth-popup-enter-from,
.auth-popup-leave-to {
  opacity: 0;
  transform: translateY(20px) scale(0.96);
}

@media (prefers-reduced-motion: reduce) {
  .auth-popup-enter-active,
  .auth-popup-leave-active {
    transition: none !important;
  }
}
</style>
