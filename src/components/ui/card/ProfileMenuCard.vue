<script setup lang="ts">
import { computed, type Component } from 'vue'
import {
  Bookmark,
  ChefHat,
  HelpCircle,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-vue-next'
import type { UserRole, ViewerRole } from '@/api/types'
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'

interface Props {
  visible?: boolean
  activePath: string
  role: ViewerRole
  userId?: string
  userName?: string
  userEmail?: string
  userAvatar?: string | null
  isDark?: boolean
}

interface ProfileMenuItem {
  label: string
  path: string
  icon: Component
  roles?: UserRole[]
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  isDark: false,
})

const emit = defineEmits<{
  (e: 'navigate', path: string): void
  (e: 'toggleTheme'): void
  (e: 'logout'): void
}>()

const userSubtitle = computed(() => {
  if (props.userEmail) return props.userEmail
  const handle = (props.userName ?? '').trim().toLowerCase().replace(/\s+/g, '')
  return handle ? `@${handle}` : `@${props.role.toLowerCase()}`
})

const profileTargetPath = computed(() =>
  props.userId ? `/chefs/${props.userId}` : '/settings/info',
)

const accountMenuItems: ProfileMenuItem[] = [
  { label: 'Personal Information', path: '/settings/info', icon: User },
  { label: 'Saved Recipes', path: '/saved', icon: Bookmark },
  { label: 'My Recipes', path: '/member/recipes', icon: ChefHat, roles: ['MEMBER', 'ADMIN'] },
  { label: 'Admin Dashboard', path: '/admin/recipes', icon: Shield, roles: ['ADMIN'] },
  { label: 'Privacy & Security', path: '/settings/security', icon: ShieldCheck },
]

const supportMenuItems: ProfileMenuItem[] = [
  { label: 'Personal Settings', path: '/settings/settings', icon: Settings },
  { label: 'Help & Support', path: '/settings/support', icon: HelpCircle },
  { label: 'Report & Feedback', path: '/settings/feedback', icon: MessageSquare },
]

const visibleAccountItems = computed(() =>
  accountMenuItems.filter((item) => {
    if (!item.roles) return true
    return props.role !== 'PUBLIC' && item.roles.includes(props.role)
  }),
)

function menuItemClass(path: string): string {
  return props.activePath === path
    ? 'bg-accent text-accent-foreground font-semibold'
    : 'text-popover-foreground hover:bg-accent hover:text-accent-foreground'
}
</script>

<template>
  <Transition
    enter-active-class="transition duration-150 ease-out origin-top-right"
    enter-from-class="opacity-0 scale-95 -translate-y-1"
    enter-to-class="opacity-100 scale-100 translate-y-0"
    leave-active-class="transition duration-100 ease-in origin-top-right"
    leave-from-class="opacity-100 scale-100 translate-y-0"
    leave-to-class="opacity-0 scale-95 -translate-y-1"
  >
    <div
      v-if="visible"
      role="menu"
      aria-label="Account menu"
      class="absolute right-0 top-full mt-2 w-72 rounded-xl bg-popover text-popover-foreground border border-border shadow-xl shadow-black/15 overflow-hidden z-50"
    >
      <!-- Header: Avatar, Display Name, Handle/Email, View Profile Link -->
      <div class="p-4 flex items-center gap-3 border-b border-border">
        <UserAvatar
          :src="userAvatar"
          :name="userName"
          size="md"
          variant="matcha"
        />
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold text-popover-foreground truncate">
            {{ userName || 'CookShare User' }}
          </p>
          <p class="text-xs text-muted-foreground truncate">
            {{ userSubtitle }}
          </p>
          <button
            type="button"
            role="menuitem"
            @click="emit('navigate', profileTargetPath)"
            class="mt-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            View your profile
          </button>
        </div>
      </div>

      <!-- Account & Navigation Actions -->
      <div class="py-1.5 border-b border-border">
        <button
          v-for="item in visibleAccountItems"
          :key="item.path"
          type="button"
          role="menuitem"
          @click="emit('navigate', item.path)"
          :class="menuItemClass(item.path)"
          class="w-full px-4 py-2 text-xs flex items-center gap-3 text-left transition-colors cursor-pointer"
        >
          <component :is="item.icon" class="w-4 h-4 shrink-0 text-muted-foreground" />
          <span class="truncate">{{ item.label }}</span>
        </button>
      </div>

      <!-- Appearance, Settings & Support -->
      <div class="py-1.5 border-b border-border">
        <button
          type="button"
          role="menuitem"
          @click="emit('toggleTheme')"
          class="w-full px-4 py-2 text-xs text-popover-foreground hover:bg-accent hover:text-accent-foreground flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <span class="flex items-center gap-3 min-w-0">
            <component
              :is="isDark ? Sun : Moon"
              class="w-4 h-4 shrink-0 text-muted-foreground"
            />
            <span class="truncate">Appearance: {{ isDark ? 'Dark' : 'Light' }}</span>
          </span>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">
            Switch
          </span>
        </button>

        <button
          v-for="item in supportMenuItems"
          :key="item.path"
          type="button"
          role="menuitem"
          @click="emit('navigate', item.path)"
          :class="menuItemClass(item.path)"
          class="w-full px-4 py-2 text-xs flex items-center gap-3 text-left transition-colors cursor-pointer"
        >
          <component :is="item.icon" class="w-4 h-4 shrink-0 text-muted-foreground" />
          <span class="truncate">{{ item.label }}</span>
        </button>
      </div>

      <!-- Sign out -->
      <div class="py-1.5">
        <button
          type="button"
          role="menuitem"
          @click="emit('logout')"
          class="w-full px-4 py-2 text-xs text-destructive hover:bg-destructive/10 flex items-center gap-3 text-left transition-colors cursor-pointer"
        >
          <LogOut class="w-4 h-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  </Transition>
</template>
