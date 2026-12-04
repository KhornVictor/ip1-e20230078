<script setup lang="ts">
import { Bell, ChefHat, LogOut, Search, Settings, Shield, User, Menu } from 'lucide-vue-next'
import type { ViewerRole } from '@/api/types'
import AppButton from '../button/AppButton.vue'
import ButtonIcon from '../button/ButtonIcon.vue'

interface Props {
  searchQuery: string
  activePath: string
  role: ViewerRole
  userName?: string
  unreadCount?: number
  hidden?: boolean
  sidebarExpanded?: boolean
}

withDefaults(defineProps<Props>(), {
  hidden: false,
  sidebarExpanded: false,
})

defineEmits<{
  (e: 'update:searchQuery', value: string): void
  (e: 'navigate', path: string): void
  (e: 'searchSubmit'): void
  (e: 'logout'): void
  (e: 'toggleSidebar'): void
}>()

function navTabClass(isActive: boolean): string {
  return isActive
    ? 'bg-background text-primary font-semibold'
    : 'text-primary-foreground/90 hover:bg-primary-foreground/15 hover:text-primary-foreground'
}

function iconActionClass(isActive = false): string {
  return isActive
    ? 'bg-background! text-primary! border-background!'
    : 'bg-primary-foreground/10! text-primary-foreground! border-primary-foreground/25! hover:bg-primary-foreground/20!'
}
</script>

<template>
  <header
    class="w-full fixed top-0 left-0 z-9999 bg-primary text-primary-foreground flex flex-row"
    :class="hidden ? '-translate-y-full pointer-events-none' : 'translate-y-0'"
  >
    <div
      v-if="role !== 'PUBLIC'"
      class="w-14 sm:w-16 h-14 flex items-center justify-center shrink-0"
    >
      <button
        type="button"
        :aria-expanded="sidebarExpanded"
        :aria-label="sidebarExpanded ? 'Collapse sidebar' : 'Expand sidebar'"
        :title="sidebarExpanded ? 'Collapse sidebar' : 'Expand sidebar'"
        @click="$emit('toggleSidebar')"
        class="w-9 h-9 rounded-lg flex items-center justify-center text-primary-foreground hover:bg-primary-foreground/15 transition-colors cursor-pointer shrink-0"
      >
        <Menu class="w-5 h-5" />
        <!-- <span class="text-lg sm:text-xl font-secondary tracking-wide">CookShare</span> -->
      </button>
    </div>
    <div
      class="w-full flex items-center justify-between gap-3 sm:gap-5 py-2"
      :class="role === 'PUBLIC' ? 'pl-4 sm:pl-6' : ''"
    >
      <div class="flex items-center justify-center shrink-0">
        <button
          type="button"
          @click="$emit('navigate', '/explore')"
          class="flex items-center gap-2 text-primary-foreground hover:text-primary-foreground/80 transition-colors cursor-pointer shrink-0"
        >
          <!-- <Home class="w-5 h-5 text-primary" /> -->
          <span class="text-lg sm:text-xl font-secondary tracking-wide">CookShare</span>
        </button>
      </div>

      <!-- Brand + Search -->
      <div v-if="role !== 'PUBLIC'" class="flex items-center justify-center gap-3 sm:gap-5 min-w-100">
        <form @submit.prevent="$emit('searchSubmit')" class="relative flex-1 max-w-xs">
          <Search
            class="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <input
            :value="searchQuery"
            @input="$emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
            type="search"
            placeholder="Search recipes..."
            class="w-full pl-9 pr-3 py-1.5 text-sm bg-background text-foreground placeholder:text-muted-foreground border border-primary-foreground/20 rounded-full focus:outline-none focus:border-primary-foreground/60 focus:ring-2 focus:ring-primary-foreground/25"
          />
        </form>
      </div>

      <!-- Role-Based Navigation & Session Controls -->
      <div class="flex items-center gap-2 sm:gap-3 flex-wrap pr-4 sm:pr-6">
        <nav
          v-if="role !== 'PUBLIC'"
          aria-label="Primary navigation"
          class="inline-flex rounded-lg border border-primary-foreground/25 overflow-hidden bg-primary-foreground/10 text-primary-foreground"
        >
          <button
            type="button"
            @click="$emit('navigate', '/explore')"
            :class="navTabClass(activePath.startsWith('/explore'))"
            class="px-3 py-1.5 text-xs font-medium border-r last:border-r-0 border-primary-foreground/20 transition-colors cursor-pointer"
          >
            Explore
          </button>

          <button
            type="button"
            @click="$emit('navigate', '/saved')"
            :class="navTabClass(activePath.startsWith('/saved'))"
            class="px-3 py-1.5 text-xs font-medium border-r last:border-r-0 border-primary-foreground/20 transition-colors cursor-pointer"
          >
            Saved
          </button>

          <button
            v-if="role === 'MEMBER' || role === 'ADMIN'"
            type="button"
            @click="$emit('navigate', '/member/recipes')"
            :class="navTabClass(activePath.startsWith('/member/recipes'))"
            class="px-3 py-1.5 text-xs font-medium border-r last:border-r-0 border-primary-foreground/20 transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <ChefHat class="w-3.5 h-3.5" />
            <span>My Recipes</span>
          </button>

          <button
            v-if="role === 'ADMIN'"
            type="button"
            @click="$emit('navigate', '/admin/recipes')"
            :class="navTabClass(activePath.startsWith('/admin'))"
            class="px-3 py-1.5 text-xs font-medium border-r last:border-r-0 border-primary-foreground/20 transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <Shield class="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
        </nav>

        <!-- Public Auth Buttons -->
        <template v-if="role === 'PUBLIC'">
          <AppButton
            size="sm"
            variant="ghost"
            class="border-primary-foreground/35! text-primary-foreground! hover:bg-primary-foreground/15! hover:text-primary-foreground!"
            @click="$emit('navigate', '/login')"
            >Login</AppButton
          >
          <AppButton
            size="sm"
            variant="secondary"
            class="bg-background! text-primary! border-background! hover:bg-secondary! hover:text-secondary-foreground!"
            @click="$emit('navigate', '/register')"
            >Register</AppButton
          >
        </template>

        <!-- Authenticated Actions -->
        <template v-else>
          <ButtonIcon
            v-if="role === 'MEMBER'"
            size="sm"
            label="Notifications"
            :active="activePath.startsWith('/member/notifications')"
            :class="iconActionClass(activePath.startsWith('/member/notifications'))"
            @click="$emit('navigate', '/member/notifications')"
          >
            <span class="relative">
              <Bell class="w-4 h-4" />
              <span
                v-if="unreadCount && unreadCount > 0"
                class="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-destructive text-destructive-foreground ring-1 ring-primary text-[9px] font-bold flex items-center justify-center"
              >
                {{ unreadCount > 9 ? '9+' : unreadCount }}
              </span>
            </span>
          </ButtonIcon>

          <ButtonIcon
            size="sm"
            :label="userName ? `${userName} Profile` : 'Profile'"
            :active="activePath.startsWith('/profile')"
            :class="iconActionClass(activePath.startsWith('/profile'))"
            @click="$emit('navigate', '/profile/info')"
          >
            <User class="w-4 h-4" />
          </ButtonIcon>

          <ButtonIcon
            size="sm"
            label="Settings"
            :active="activePath === '/profile/settings'"
            :class="iconActionClass(activePath === '/profile/settings')"
            @click="$emit('navigate', '/profile/settings')"
          >
            <Settings class="w-4 h-4" />
          </ButtonIcon>

          <ButtonIcon
            size="sm"
            label="Sign out"
            class="bg-primary-foreground/10! text-primary-foreground! border-primary-foreground/25! hover:bg-destructive! hover:text-destructive-foreground! hover:border-destructive!"
            @click="$emit('logout')"
          >
            <LogOut class="w-4 h-4" />
          </ButtonIcon>
        </template>
      </div>
    </div>
  </header>
</template>
