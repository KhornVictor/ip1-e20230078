<script setup lang="ts">
import {
  ArrowRight,
  ArrowUp,
  ChefHat
} from 'lucide-vue-next'
import type { ViewerRole } from '@/api/types'

interface Props {
  role: ViewerRole
}

const props = defineProps<Props>()
const emit = defineEmits<{
  (e: 'navigate', path: string): void
  (e: 'backToTop'): void
}>()

const currentYear = new Date().getFullYear()

function handleBackToTop(event: MouseEvent) {
  emit('backToTop')
  const triggerEl = event.currentTarget as HTMLElement | null
  const scrollPane = triggerEl?.closest('.thin-scrollbar') as HTMLElement | null
  if (scrollPane) {
    if (typeof scrollPane.scrollTo === 'function') {
      scrollPane.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      scrollPane.scrollTop = 0
    }
    return
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}
</script>

<template>
  <footer class="w-full border-t border-border bg-card text-(--primary) mt-4">

    <!-- Multi-Column Footer Content -->
    <div class="w-full mx-auto px-10 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
      <!-- Brand Summary -->
      <div class="lg:col-span-5 space-y-3">
        <button
          type="button"
          @click="emit('navigate', '/explore')"
          class="inline-flex items-center gap-2.5 text-foreground hover:text-primary transition-colors cursor-pointer"
        >
          <span class="w-9 h-9 rounded-xl bg-secondary text-primary flex items-center justify-center border border-border">
            <ChefHat class="w-5 h-5" />
          </span>
          <span class="text-2xl font-secondary tracking-wide">CookShare</span>
        </button>

        <p class="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-sm">
          Authentic Cambodian classics and everyday homemade recipes curated by home chefs and culinary storytellers.
        </p>
      </div>

      <!-- Discover Links -->
      <div class="lg:col-span-3 space-y-3">
        <h3 class="text-xs font-bold uppercase tracking-wider text-foreground">Discover</h3>
        <ul class="space-y-2 text-xs text-muted-foreground">
          <li>
            <button
              type="button"
              @click="emit('navigate', '/explore')"
              class="hover:text-primary transition-colors cursor-pointer"
            >
              Explore All Recipes
            </button>
          </li>
          <template v-if="props.role === 'PUBLIC'">
            <li>
              <button
                type="button"
                @click="emit('navigate', '/register')"
                class="hover:text-primary transition-colors cursor-pointer"
              >
                Create Free Account
              </button>
            </li>
            <li>
              <button
                type="button"
                @click="emit('navigate', '/login')"
                class="hover:text-primary transition-colors cursor-pointer"
              >
                Member Sign In
              </button>
            </li>
          </template>
          <template v-else>
            <li>
              <button
                type="button"
                @click="emit('navigate', '/saved')"
                class="hover:text-primary transition-colors cursor-pointer"
              >
                Saved Cookbook
              </button>
            </li>
            <li>
              <button
                type="button"
                @click="emit('navigate', '/profile/info')"
                class="hover:text-primary transition-colors cursor-pointer"
              >
                Personal Profile
              </button>
            </li>
          </template>
        </ul>
      </div>

      <!-- Kitchen & Workspace Links -->
      <div class="lg:col-span-4 space-y-3">
        <h3 class="text-xs font-bold uppercase tracking-wider text-foreground">
          {{ props.role === 'PUBLIC' ? 'Community Benefits' : 'Workspace' }}
        </h3>

        <div v-if="props.role === 'PUBLIC'" class="rounded-2xl border border-border bg-background p-4 space-y-2.5">
          <p class="text-xs text-muted-foreground leading-relaxed">
            Ready to publish your own dishes, save favorite ingredients, and rate chef creations?
          </p>
          <button
            type="button"
            @click="emit('navigate', '/register')"
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-hover transition-colors cursor-pointer"
          >
            <span>Join CookShare free</span>
            <ArrowRight class="w-3.5 h-3.5" />
          </button>
        </div>

        <ul v-else class="space-y-2 text-xs text-muted-foreground">
          <li v-if="role === 'MEMBER' || role === 'ADMIN'">
            <button
              type="button"
              @click="emit('navigate', '/member/recipes')"
              class="hover:text-primary transition-colors cursor-pointer"
            >
              My Recipe Studio
          </button>
          </li>
          <li v-if="role === 'ADMIN'">
            <button
              type="button"
              @click="emit('navigate', '/admin/recipes')"
              class="hover:text-primary transition-colors cursor-pointer"
            >
              Admin Moderation Console
            </button>
          </li>
          <li>
            <button
              type="button"
              @click="emit('navigate', '/profile/settings')"
              class="hover:text-primary transition-colors cursor-pointer"
            >
              Account Settings
            </button>
          </li>
          <li>
            <button
              type="button"
              @click="emit('navigate', '/profile/support')"
              class="hover:text-primary transition-colors cursor-pointer"
            >
              Help &amp; Support
            </button>
          </li>
        </ul>
      </div>
    </div>

    <!-- Bottom Legal & Back-to-Top Strip -->
    <div class="border-t border-border/80 bg-muted/30">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
        <p>&copy; {{ currentYear }} CookShare. Freshly cooked with Vue 3 &amp; NestJS.</p>

        <div class="flex items-center gap-3">

          <button
            type="button"
            @click="handleBackToTop"
            class="inline-flex items-center gap-1.5 rounded-full border border-border bg-card hover:bg-muted px-3 py-1 text-xs font-medium text-foreground transition-colors cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  </footer>
</template>
