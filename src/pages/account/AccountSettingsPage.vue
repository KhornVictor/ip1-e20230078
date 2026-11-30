<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Moon, Sun } from 'lucide-vue-next'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'

const router = useRouter()
const { notifySuccess } = useNotification()

const isDark = ref(document.documentElement.classList.contains('dark'))
const compactCards = ref(false)
const emailDigest = ref(true)

function toggleTheme() {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  notifySuccess(`Switched to ${isDark.value ? 'Dark' : 'Light'} theme.`)
}
</script>

<template>
  <div class="rounded-2xl border border-border bg-card p-6 space-y-5">
    <div>
      <h1 class="text-lg sm:text-xl font-bold text-foreground">Personal Settings</h1>
      <p class="text-xs text-muted-foreground">Customize display appearance and quick navigation.</p>
    </div>

    <div class="space-y-3 text-xs">
      <div class="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/30">
        <div>
          <p class="font-bold text-foreground">Color Theme</p>
          <p class="text-muted-foreground">Toggle between sage light mode and deep forest dark mode.</p>
        </div>
        <AppButton size="sm" variant="outline" @click="toggleTheme">
          <component :is="isDark ? Sun : Moon" class="w-3.5 h-3.5" />
          <span>{{ isDark ? 'Light Mode' : 'Dark Mode' }}</span>
        </AppButton>
      </div>

      <label class="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/30 cursor-pointer">
        <div>
          <p class="font-bold text-foreground">Review & Moderation Alerts</p>
          <p class="text-muted-foreground">Show toast alerts for recipe interactions and role changes.</p>
        </div>
        <input v-model="emailDigest" type="checkbox" class="w-4 h-4 accent-primary" />
      </label>

      <label class="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/30 cursor-pointer">
        <div>
          <p class="font-bold text-foreground">Compact Recipe Cards</p>
          <p class="text-muted-foreground">Optimize recipe metadata spacing when browsing 220+ recipes.</p>
        </div>
        <input v-model="compactCards" type="checkbox" class="w-4 h-4 accent-primary" />
      </label>
    </div>

    <div class="flex flex-wrap gap-2 pt-2 border-t border-border">
      <AppButton size="sm" variant="outline" @click="router.push('/profile/feedback')">Report & Feedback</AppButton>
      <AppButton size="sm" variant="outline" @click="router.push('/profile/support')">Help & Support</AppButton>
    </div>
  </div>
</template>
