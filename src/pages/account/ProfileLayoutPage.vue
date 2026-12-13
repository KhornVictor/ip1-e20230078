<script setup lang="ts">
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Bell,
  ChefHat,
  HelpCircle,
  MessageSquare,
  Settings,
  ShieldCheck,
  User,
} from 'lucide-vue-next'
import { useAuthSession } from '@/hooks/useAuthSession'

const route = useRoute()
const router = useRouter()
const { user, role } = useAuthSession()

interface ProfileNavItem {
  to: string
  label: string
  icon: typeof User
  roles?: Array<'USER' | 'MEMBER' | 'ADMIN'>
}

const allItems: ProfileNavItem[] = [
  { to: '/settings/info', label: 'Personal Information', icon: User },
  {
    to: '/member/recipes',
    label: 'My Recipes (CRUD)',
    icon: ChefHat,
    roles: ['MEMBER', 'ADMIN'],
  },
  {
    to: '/member/notifications',
    label: 'Notifications (CRUD)',
    icon: Bell,
    roles: ['MEMBER', 'ADMIN'],
  },
  { to: '/settings/security', label: 'Privacy & Security', icon: ShieldCheck },
  { to: '/settings/settings', label: 'Personal Settings', icon: Settings },
  { to: '/settings/feedback', label: 'Report & Feedback', icon: MessageSquare },
  { to: '/settings/support', label: 'Help & Support', icon: HelpCircle },
]

const navItems = computed(() =>
  allItems.filter((item) => {
    if (!item.roles) return true
    return role.value !== 'PUBLIC' && item.roles.includes(role.value)
  }),
)
</script>

<template>
  <section class="max-w-6xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 md:grid-cols-4 gap-6">
    <aside class="md:col-span-1 rounded-2xl border border-border bg-card p-4 space-y-4 h-fit">
      <div class="pb-3 border-b border-border flex items-center gap-3">
        <UserAvatar :src="user?.avatarUrl" :name="user?.name" size="lg" variant="matcha" />
        <div class="min-w-0 space-y-1">
          <p class="text-sm font-bold text-foreground truncate">{{ user?.name }}</p>
          <p class="text-xs text-muted-foreground truncate">{{ user?.email }}</p>
          <span class="inline-block px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-secondary text-secondary-foreground">
            {{ role }} Account
          </span>
        </div>
      </div>

      <nav class="space-y-1">
        <button
          v-for="item in navItems"
          :key="item.to"
          type="button"
          @click="router.push(item.to)"
          :class="
            route.path === item.to
              ? 'bg-primary text-primary-foreground font-semibold'
              : 'text-foreground hover:bg-muted'
          "
          class="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer"
        >
          <component :is="item.icon" class="w-4 h-4 shrink-0" />
          <span>{{ item.label }}</span>
        </button>
      </nav>
    </aside>

    <div class="md:col-span-3">
      <router-view />
    </div>
  </section>
</template>
