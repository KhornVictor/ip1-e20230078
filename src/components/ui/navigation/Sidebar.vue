<script setup lang="ts">
import { computed } from 'vue'
import {
  AlertCircle,
  Bell,
  Bookmark,
  ChefHat,
  Home,
  Settings,
  Terminal,
  Users,
  UtensilsCrossed,
} from 'lucide-vue-next'
import type { UserRole, ViewerRole } from '@/api/types'
import ButtonIcon from '../button/ButtonIcon.vue'

defineOptions({
  name: 'AppSidebar',
})

interface SidebarItem {
  path: string
  label: string
  icon: typeof Home
  roles?: UserRole[]
}

const props = withDefaults(
  defineProps<{
    activePath: string
    role: ViewerRole
    expanded?: boolean
    userName?: string | null
    userAvatar?: string | null
  }>(),
  {
    expanded: false,
    userName: '',
    userAvatar: null,
  },
)
defineEmits<{ (e: 'navigate', path: string): void }>()

const sidebarButtonClass = computed(() =>
  props.expanded ? 'w-full! justify-start! px-3 gap-2.5' : '',
)

const allItems: SidebarItem[] = [
  { path: '/explore', label: 'Explore View', icon: Home },
  { path: '/saved', label: 'Saved Recipes', icon: Bookmark },
  { path: '/member/recipes', label: 'My Recipes', icon: ChefHat, roles: ['MEMBER', 'ADMIN'] },
  {
    path: '/member/notifications',
    label: 'Notifications',
    icon: Bell,
    roles: ['MEMBER', 'ADMIN'],
  },
  { path: '/admin/users', label: 'User Table', icon: Users, roles: ['ADMIN'] },
  { path: '/admin/recipes', label: 'Food Table', icon: UtensilsCrossed, roles: ['ADMIN'] },
  { path: '/admin/reports', label: 'Report Table', icon: AlertCircle, roles: ['ADMIN'] },
  { path: '/admin/terminal', label: 'Terminal & API Logs', icon: Terminal, roles: ['ADMIN'] },
]

const visibleItems = computed(() =>
  allItems.filter((item) => {
    if (!item.roles) return true
    return props.role !== 'PUBLIC' && item.roles.includes(props.role)
  }),
)
</script>

<template>
  <aside
    aria-label="Sidebar navigation"
    :class="expanded ? 'w-56 sm:w-60 px-2 sm:px-3' : 'w-14 sm:w-16 items-center'"
    class="h-full shrink-0 bg-card flex flex-col justify-between py-3 border-r border-border transition-[width] duration-200 ease-out overflow-x-hidden overflow-y-auto"
  >
    <div class="flex flex-col gap-2" :class="expanded ? 'w-full items-stretch' : 'items-center'">
      <ButtonIcon
        v-for="item in visibleItems"
        :key="item.path"
        :active="activePath.startsWith(item.path)"
        :label="item.label"
        :class="sidebarButtonClass"
        @click="$emit('navigate', item.path)"
      >
        <component :is="item.icon" class="w-4 h-4 shrink-0" />
        <span v-if="expanded" class="text-xs font-medium whitespace-nowrap truncate">
          {{ item.label }}
        </span>
      </ButtonIcon>
    </div>

    <div class="pt-2" :class="expanded ? 'w-full' : ''">
      <ButtonIcon
        :active="activePath === '/settings/settings' || activePath === '/settings/info'"
        label="Profile & Settings"
        :class="sidebarButtonClass"
        @click="$emit('navigate', '/settings/info')"
      >
        <Settings class="w-4 h-4 shrink-0" />
        <span v-if="expanded" class="text-xs font-medium whitespace-nowrap truncate">
          Profile &amp; Settings
        </span>
      </ButtonIcon>
    </div>
  </aside>
</template>
