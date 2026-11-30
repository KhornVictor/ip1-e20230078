<script setup lang="ts">
import {
  AlertCircle,
  HelpCircle,
  Home,
  MessageSquare,
  Settings,
  Terminal,
  Users,
  UtensilsCrossed,
} from 'lucide-vue-next'
import ButtonIcon from '../button/ButtonIcon.vue'

interface SidebarItem {
  path: string
  label: string
  icon: typeof Home
}

defineProps<{ activePath: string }>()
defineEmits<{ (e: 'navigate', path: string): void }>()

const topItems: SidebarItem[] = [
  { path: '/explore', label: 'Explore View', icon: Home },
  { path: '/admin/users', label: 'User Table', icon: Users },
  { path: '/admin/recipes', label: 'Food Table', icon: UtensilsCrossed },
  { path: '/admin/reports', label: 'Report Table', icon: AlertCircle },
  { path: '/admin/terminal', label: 'Terminal & API Logs', icon: Terminal },
  { path: '/profile/feedback', label: 'System Feedback', icon: MessageSquare },
  { path: '/profile/support', label: 'Help & Support', icon: HelpCircle },
]
</script>

<template>
  <aside
    aria-label="Admin sidebar"
    class="w-14 h-full sm:w-16 shrink-0 border-r border-border bg-card flex flex-col items-center justify-between py-3"
  >
    <div class="flex flex-col items-center gap-2.5">
      <ButtonIcon
        v-for="item in topItems"
        :key="item.path"
        :active="activePath.startsWith(item.path)"
        :label="item.label"
        @click="$emit('navigate', item.path)"
      >
        <component :is="item.icon" class="w-4 h-4" />
      </ButtonIcon>
    </div>

    <ButtonIcon
      :active="activePath === '/profile/settings' || activePath === '/profile/info'"
      label="Profile & Settings"
      @click="$emit('navigate', '/profile/info')"
    >
      <Settings class="w-4 h-4" />
    </ButtonIcon>
  </aside>
</template>
