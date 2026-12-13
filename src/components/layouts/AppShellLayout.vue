<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Sidebar from '@/components/ui/navigation/Sidebar.vue'
import AppNavbar from '@/components/ui/navigation/AppNavbar.vue'
import BreadCrumbs, { type CrumbItem } from '@/components/ui/navigation/BreadCrumbs.vue'
import NotificationCard from '@/components/ui/card/NotificationCard.vue'
import ScrollBoundaryBlur from '@/components/ui/effects/ScrollBoundaryBlur.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { accountRequests } from '@/requests/account.requests'

const route = useRoute()
const router = useRouter()
const { role, user, logoutSession } = useAuthSession()
const { notification, notifyInfo, dismiss } = useNotification()

const searchQuery = ref(typeof route.query.q === 'string' ? route.query.q : '')

watch(
  () => route.query.q,
  (q) => {
    searchQuery.value = typeof q === 'string' ? q : ''
  },
)

const unreadCount = computed(
  () => accountRequests.notifications.value.filter((n) => !n.read).length,
)

const breadcrumbs = computed<CrumbItem[]>(() => {
  const title = typeof route.meta.breadcrumb === 'string' ? route.meta.breadcrumb : 'Explore'
  const crumbs: CrumbItem[] = [{ label: 'Home', value: '/explore' }]
  if (route.path.startsWith('/admin')) {
    crumbs.push({ label: 'Admin', value: '/admin/recipes' })
  } else if (route.path.startsWith('/member')) {
    crumbs.push({ label: 'Member', value: '/member/recipes' })
  } else if (route.path.startsWith('/settings')) {
    crumbs.push({ label: 'Settings', value: '/settings/info' })
  }
  if (title !== 'Explore') {
    crumbs.push({ label: title })
  }
  return crumbs
})

const navContainerRef = ref<HTMLElement | null>(null)
const scrollContainerRef = ref<HTMLElement | null>(null)
provide('shellScrollContainer', scrollContainerRef)
const navHeightPx = ref(58)
const isNavbarHidden = ref(false)
const isSidebarExpanded = ref(false)
let navObserver: ResizeObserver | null = null

function toggleSidebar() {
  isSidebarExpanded.value = !isSidebarExpanded.value
}

function scrollExploreToTop() {
  const feedEl =
    scrollContainerRef.value ??
    (document.querySelector('.thin-scrollbar') as HTMLElement | null)
  if (feedEl) {
    if (typeof feedEl.scrollTo === 'function') {
      feedEl.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      feedEl.scrollTop = 0
    }
    return
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}

function updateNavHeight() {
  const headerEl = navContainerRef.value?.querySelector('header')
  if (headerEl) {
    const measured = Math.ceil(headerEl.getBoundingClientRect().height)
    if (measured > 0) navHeightPx.value = measured
  }
}

function navigateTo(path: string) {
  if (path === '/explore' && route.path === '/explore') {
    scrollExploreToTop()
    return
  }
  void router.push(path)
}

function handleSearchUpdate(val: string) {
  searchQuery.value = val
  if (route.path === '/explore') {
    void router.replace({
      path: '/explore',
      query: { ...route.query, q: val.trim() || undefined },
    })
  }
}

function handleSearchSubmit() {
  void router.push({
    path: '/explore',
    query: searchQuery.value.trim() ? { q: searchQuery.value.trim() } : {},
  })
}

watch(
  () => route.fullPath,
  () => {
    isNavbarHidden.value = false
    if (scrollContainerRef.value) {
      scrollContainerRef.value.scrollTop = 0
    }
  },
)

onMounted(() => {
  updateNavHeight()
  const headerEl = navContainerRef.value?.querySelector('header')
  if (headerEl && typeof ResizeObserver !== 'undefined') {
    navObserver = new ResizeObserver(() => updateNavHeight())
    navObserver.observe(headerEl)
  }
})

onBeforeUnmount(() => {
  navObserver?.disconnect()
  navObserver = null
})

async function handleLogout() {
  await logoutSession()
  notifyInfo('Signed out safely and cleared refresh cookie.', 'Signed Out')
  void router.push('/explore')
}
</script>

<template>
  <div class="h-screen w-full overflow-hidden bg-background text-foreground flex">
    <div ref="navContainerRef" class="flex-1 min-w-0 flex flex-col overflow-hidden">
      <AppNavbar
        :search-query="searchQuery"
        :active-path="route.path"
        :role="role"
        :user-id="user?.id"
        :user-name="user?.name"
        :user-email="user?.email"
        :user-avatar="user?.avatarUrl"
        :unread-count="unreadCount"
        :hidden="isNavbarHidden"
        :sidebar-expanded="isSidebarExpanded"
        @update:search-query="handleSearchUpdate"
        @search-submit="handleSearchSubmit"
        @navigate="navigateTo"
        @logout="handleLogout"
        @toggle-sidebar="toggleSidebar"
      />

      <!-- Global Notification Toast -->
      <div
        class="fixed right-1 z-10000 px-4 w-full max-w-md pointer-events-none flex justify-center items-start duration-300 ease-out"
        :class="isNavbarHidden ? 'top-4' : 'top-18'"
      >
        <div
          class="w-full"
          :class="notification.visible ? 'pointer-events-auto' : 'pointer-events-none'"
        >
          <NotificationCard
            :visible="notification.visible"
            :type="notification.type"
            :title="notification.title"
            :message="notification.message"
            @close="dismiss"
          />
        </div>
      </div>

      <div class="flex-1 min-h-0 flex overflow-hidden w-full" :style="{ paddingTop: `${navHeightPx}px` }">
        <div class="shrink-0 h-full min-h-0">
          <Sidebar
            v-if="role !== 'PUBLIC'"
            :active-path="route.path"
            :role="role"
            :user-name="user?.name"
            :user-avatar="user?.avatarUrl"
            :expanded="isSidebarExpanded"
            @navigate="navigateTo"
          />
        </div>
        <div
          ref="scrollContainerRef"
          :style="{ '--shell-viewport-height': `calc(100vh - ${navHeightPx}px)` }"
          class="flex-1 min-w-0 h-full min-h-0 flex flex-col overflow-y-scroll thin-scrollbar"
        >
          <div v-if="route.path !== '/explore'" class="px-4 sm:px-6 py-4 shrink-0">
            <BreadCrumbs :items="breadcrumbs" @navigate="navigateTo('/explore')" />
          </div>

          <ScrollBoundaryBlur
            tag="main"
            :scroll-container="scrollContainerRef"
            :reset-key="route.fullPath"
            class="flex-1 shrink-0 flex flex-col"
          >
            <router-view />
          </ScrollBoundaryBlur>
        </div>
      </div>
    </div>
  </div>
</template>
