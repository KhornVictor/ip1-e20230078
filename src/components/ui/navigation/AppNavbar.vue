<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import { ChevronLeft, Bell, ChefHat, Menu, Search, Shield } from 'lucide-vue-next'
import type { ViewerRole } from '@/api/types'
import AppButton from '../button/AppButton.vue'
import ButtonIcon from '../button/ButtonIcon.vue'
import ButtonImage from '../button/ButtonImage.vue'
import ProfileMenuCard from '../card/ProfileMenuCard.vue'

interface Props {
  searchQuery: string
  activePath: string
  role: ViewerRole
  userId?: string
  userName?: string
  userEmail?: string
  userAvatar?: string | null
  unreadCount?: number
  hidden?: boolean
  sidebarExpanded?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  hidden: false,
  sidebarExpanded: false,
})

const emit = defineEmits<{
  (e: 'update:searchQuery', value: string): void
  (e: 'navigate', path: string): void
  (e: 'searchSubmit'): void
  (e: 'logout'): void
  (e: 'toggleSidebar'): void
}>()

const isProfileMenuOpen = ref(false)
const profileMenuRef = ref<HTMLElement | null>(null)
const isDark = ref(false)

const isProfileActive = computed(
  () => props.activePath.startsWith('/settings') && props.activePath !== '/settings/settings',
)

function syncThemeState() {
  if (typeof document !== 'undefined') {
    isDark.value = document.documentElement.classList.contains('dark')
  }
}

function toggleProfileMenu() {
  isProfileMenuOpen.value = !isProfileMenuOpen.value
  if (isProfileMenuOpen.value) {
    syncThemeState()
  }
}

function navigateFromMenu(path: string) {
  isProfileMenuOpen.value = false
  emit('navigate', path)
}

function handleMenuLogout() {
  isProfileMenuOpen.value = false
  emit('logout')
}

function toggleTheme() {
  isDark.value = !isDark.value
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark.value)
  }
}

function handleDocumentClick(event: MouseEvent) {
  if (!isProfileMenuOpen.value) return
  const target = event.target as Node | null
  if (target && profileMenuRef.value && !profileMenuRef.value.contains(target)) {
    isProfileMenuOpen.value = false
  }
}

function handleDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isProfileMenuOpen.value) {
    isProfileMenuOpen.value = false
  }
}

watch(
  () => props.activePath,
  () => {
    isProfileMenuOpen.value = false
  },
)

onMounted(() => {
  syncThemeState()
  if (typeof document !== 'undefined') {
    document.addEventListener('click', handleDocumentClick)
    document.addEventListener('keydown', handleDocumentKeydown)
  }
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('click', handleDocumentClick)
    document.removeEventListener('keydown', handleDocumentKeydown)
  }
})

function navTabClass(isActive: boolean): string {
  return isActive
    ? 'bg-background text-primary font-semibold'
    : 'text-primary-foreground/90 hover:bg-primary-foreground/15 hover:text-primary-foreground'
}

function iconActionClass(isActive = false): string {
  return isActive
    ? 'bg-background! text-primary!'
    : 'bg-primary-foreground/10! text-primary-foreground! hover:bg-primary-foreground/20!'
}
</script>

<template>
  <header
    class="w-full h-14 fixed top-0 left-0 z-9999 bg-primary/85 backdrop-blur-md shadow-lg shadow-black/10 text-primary-foreground flex flex-row"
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
          class="group flex items-center text-primary-foreground hover:text-primary-foreground/80 transition-colors cursor-pointer shrink-0"
        >
          <!-- <Home class="w-5 h-5 text-primary" /> -->
          <Transition name="back-chevron">
            <span
              v-if="activePath !== '/explore'"
              class="inline-flex items-center justify-center w-5 mr-1.5 overflow-hidden shrink-0"
            >
              <ChevronLeft
                class="w-5 h-5 transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
              />
            </span>
          </Transition>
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
            class="w-full pl-9 pr-3 py-1.5 text-sm bg-background text-foreground placeholder:text-muted-foreground border-0 rounded-full focus:outline-none focus:ring-2 focus:ring-primary-foreground/25"
          />
        </form>
      </div>

      <!-- Role-Based Navigation & Session Controls -->
      <div class="flex items-center gap-2 sm:gap-3 flex-wrap pr-4 sm:pr-6">
        <nav
          v-if="role !== 'PUBLIC'"
          aria-label="Primary navigation"
          class="inline-flex rounded-lg overflow-hidden bg-primary-foreground/10 text-primary-foreground"
        >
          <button
            type="button"
            @click="$emit('navigate', '/explore')"
            :class="navTabClass(activePath.startsWith('/explore'))"
            class="px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
          >
            Explore
          </button>

          <button
            type="button"
            @click="$emit('navigate', '/saved')"
            :class="navTabClass(activePath.startsWith('/saved'))"
            class="px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
          >
            Saved
          </button>

          <button
            v-if="role === 'MEMBER' || role === 'ADMIN'"
            type="button"
            @click="$emit('navigate', '/member/recipes')"
            :class="navTabClass(activePath.startsWith('/member/recipes'))"
            class="px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <ChefHat class="w-3.5 h-3.5" />
            <span>My Recipes</span>
          </button>

          <button
            v-if="role === 'ADMIN'"
            type="button"
            @click="$emit('navigate', '/admin/recipes')"
            :class="navTabClass(activePath.startsWith('/admin'))"
            class="px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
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
            class="border-transparent! bg-primary-foreground/10! text-primary-foreground! hover:bg-primary-foreground/20! hover:text-primary-foreground!"
            @click="$emit('navigate', '/login')"
            >Login</AppButton
          >
          <AppButton
            size="sm"
            variant="secondary"
            class="bg-background! text-primary! border-transparent! hover:bg-secondary! hover:text-secondary-foreground!"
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

          <div ref="profileMenuRef" class="relative flex justify-center items-center border-2 border-white rounded-full">
            <ButtonImage
              size="sm"
              shape="circle"
              :label="userName ? `${userName} Profile` : 'Profile'"
              :active="isProfileMenuOpen || isProfileActive"
              aria-haspopup="menu"
              :aria-expanded="isProfileMenuOpen"
              :class="[
                iconActionClass(isProfileMenuOpen || isProfileActive),
                isProfileMenuOpen || isProfileActive
                  ? 'ring-2! ring-primary-foreground! ring-offset-0!'
                  : 'ring-1! ring-primary-foreground/25! hover:ring-primary-foreground/60!',
              ]"
              @click="toggleProfileMenu"
            >
              <UserAvatar
                :src="userAvatar"
                :name="userName"
                size="full"
                :variant="isProfileMenuOpen || isProfileActive ? 'default' : 'matcha'"
              />
            </ButtonImage>

            <ProfileMenuCard
              :visible="isProfileMenuOpen"
              :active-path="activePath"
              :role="role"
              :user-id="userId"
              :user-name="userName"
              :user-email="userEmail"
              :user-avatar="userAvatar"
              :is-dark="isDark"
              @navigate="navigateFromMenu"
              @toggle-theme="toggleTheme"
              @logout="handleMenuLogout"
            />
          </div>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.back-chevron-enter-active {
  transition:
    width 240ms cubic-bezier(0.22, 1, 0.36, 1),
    margin-right 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 200ms ease-out,
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.back-chevron-leave-active {
  transition:
    width 180ms ease-in,
    margin-right 180ms ease-in,
    opacity 140ms ease-in,
    transform 180ms ease-in;
}

.back-chevron-enter-from,
.back-chevron-leave-to {
  width: 0;
  margin-right: 0;
  opacity: 0;
  transform: translateX(-6px) scale(0.75);
}

@media (prefers-reduced-motion: reduce) {
  .back-chevron-enter-active,
  .back-chevron-leave-active {
    transition: none !important;
  }
}
</style>
