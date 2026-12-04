import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import { routes } from '../router'
import { useAuthStore } from '../stores/auth'
import { invalidateCache } from '../hooks/useQueryCache'
import { publicApiService } from '../services/public.service'

describe('App Router & 4-Role Flow', () => {
  beforeEach(() => {
    invalidateCache()
    setActivePinia(createPinia())
    useAuthStore().hydrated = true
    vi.spyOn(publicApiService, 'listCategories').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listTags').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listRecipes').mockResolvedValue({
      items: [],
      meta: {
        totalItems: 0,
        page: 1,
        limit: 6,
        totalPages: 1,
        hasPrev: false,
        hasNext: false,
      },
    })
  })

  it('mounts public Explore route cleanly without authentication', async () => {
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/explore')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })

    expect(wrapper.text()).toContain('CookShare')
    expect(wrapper.text()).toContain('Login')
    expect(wrapper.text()).toContain('Register')
    expect(wrapper.text()).toContain('Discover Cook')
  })

  it('redirects unauthenticated guests from /admin/users to /login', async () => {
    const authStore = useAuthStore()
    authStore.hydrated = true

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    testRouter.beforeEach((to) => {
      if (to.meta.requiresAuth && !authStore.isAuthenticated) {
        return { path: '/login', query: { redirect: to.fullPath } }
      }
      return true
    })

    await testRouter.push('/admin/users')
    await testRouter.isReady()
    expect(testRouter.currentRoute.value.path).toBe('/login')
  })

  it('hides the navbar when scrolling down and reveals it when scrolling up', async () => {
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/explore')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })

    const header = wrapper.get('header')
    const scrollContainer = wrapper.get('.thin-scrollbar')
    const scrollEl = scrollContainer.element as HTMLElement

    expect(header.classes()).toContain('translate-y-0')
    expect(header.classes()).not.toContain('-translate-y-full')

    Object.defineProperty(scrollEl, 'scrollTop', {
      value: 200,
      writable: true,
      configurable: true,
    })
    await scrollContainer.trigger('scroll')
    expect(header.classes()).toContain('-translate-y-full')

    scrollEl.scrollTop = 300
    await scrollContainer.trigger('scroll')
    expect(header.classes()).toContain('-translate-y-full')

    scrollEl.scrollTop = 120
    await scrollContainer.trigger('scroll')
    expect(header.classes()).toContain('translate-y-0')
    expect(header.classes()).not.toContain('-translate-y-full')

    scrollEl.scrollTop = 240
    await scrollContainer.trigger('scroll')
    expect(header.classes()).toContain('-translate-y-full')

    scrollEl.scrollTop = 10
    await scrollContainer.trigger('scroll')
    expect(header.classes()).toContain('translate-y-0')
  })

  it('renders the modern footer and animated recipe grid cleanly', async () => {
    vi.spyOn(publicApiService, 'listRecipes').mockResolvedValueOnce({
      items: [
        {
          id: 'r-1',
          title: 'Fish Amok',
          description: 'Steamed coconut fish curry',
          cookingTimeMinutes: 35,
          difficulty: 'MEDIUM',
          imageUrl: null,
          status: 'PUBLISHED',
          categoryId: 'c-1',
          authorId: 'u-1',
          createdAt: '2026-11-28T00:00:00Z',
          updatedAt: '2026-11-28T00:00:00Z',
          averageRating: 4.8,
          reviewCount: 12,
          favoriteCount: 25,
          isFavorited: false,
          category: { id: 'c-1', name: 'Main Course', description: null },
          author: { id: 'u-1', name: 'Chef Sokha', role: 'MEMBER' },
          ingredients: [],
          steps: [],
          tags: [],
        },
      ],
      meta: {
        totalItems: 227,
        page: 1,
        limit: 6,
        totalPages: 38,
        hasPrev: false,
        hasNext: true,
      },
    })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/explore')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('227')
    const card = wrapper.get('article')
    expect(card.text()).toContain('Fish Amok')
    expect(card.attributes('style')).toContain('--card-enter-delay: 0ms')

    const footer = wrapper.get('footer')
    expect(footer.text()).toContain('CookShare')
    expect(footer.text()).toContain('Create Free Account')
    expect(footer.text()).toContain('Member Sign In')
    expect(footer.text()).toContain('Join CookShare free')
    expect(footer.text()).toContain('Back to top')
  })

  it('mounts AuthPage directly with CardLoginCard on /login', async () => {
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/login')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Discover Cook & Share')
    expect(wrapper.text()).toContain('Back to Explore')
    expect(wrapper.text()).toContain('Seeded Demo Logins')
  })

  it('toggles Tag Strip and Difficulty/Sort bar when clicking the category menu button', async () => {
    const authStore = useAuthStore()
    authStore.setSession('valid-token', {
      id: 'u-1',
      name: 'Sokha',
      email: 'user@cookshare.itc.kh',
      role: 'USER',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    })

    vi.spyOn(publicApiService, 'listCategories').mockResolvedValueOnce([
      { id: 'c-1', name: 'Main Course', description: null },
    ])
    vi.spyOn(publicApiService, 'listTags').mockResolvedValueOnce([
      { id: 't-1', name: 'Quick' },
    ])

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/explore')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    const menuBtn = wrapper.get('button[aria-label="Toggle filters menu"]')
    expect(menuBtn.attributes('aria-expanded')).toBe('false')
    expect(wrapper.text()).toContain('All Categories')
    expect(wrapper.text()).not.toContain('Difficulty')
    expect(wrapper.text()).not.toContain('#Quick')

    await menuBtn.trigger('click')
    expect(menuBtn.attributes('aria-expanded')).toBe('true')
    expect(wrapper.text()).toContain('Difficulty')
    expect(wrapper.text()).toContain('Sort by:')
    expect(wrapper.text()).toContain('#Quick')

    await menuBtn.trigger('click')
    expect(menuBtn.attributes('aria-expanded')).toBe('false')
    expect(wrapper.text()).not.toContain('Difficulty')
  })

  it('expands and shrinks the sidebar when clicking the navbar menu toggle button', async () => {
    const authStore = useAuthStore()
    authStore.setSession('valid-token', {
      id: 'u-2',
      name: 'Admin',
      email: 'admin@cookshare.itc.kh',
      role: 'ADMIN',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/explore')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    const sidebar = wrapper.get('aside[aria-label="Sidebar navigation"]')
    const toggleBtn = wrapper.get('button[aria-label="Expand sidebar"]')

    expect(toggleBtn.attributes('aria-expanded')).toBe('false')
    expect(sidebar.classes()).toContain('w-14')
    expect(sidebar.text()).not.toContain('Explore View')

    await toggleBtn.trigger('click')
    expect(toggleBtn.attributes('aria-expanded')).toBe('true')
    expect(toggleBtn.attributes('aria-label')).toBe('Collapse sidebar')
    expect(sidebar.classes()).toContain('w-56')
    expect(sidebar.text()).toContain('Explore View')
    expect(sidebar.text()).toContain('Saved Recipes')
    expect(sidebar.text()).toContain('My Recipes')
    expect(sidebar.text()).toContain('User Table')
    expect(sidebar.text()).toContain('Profile & Settings')

    await toggleBtn.trigger('click')
    expect(toggleBtn.attributes('aria-expanded')).toBe('false')
    expect(toggleBtn.attributes('aria-label')).toBe('Expand sidebar')
    expect(sidebar.classes()).toContain('w-14')
    expect(sidebar.text()).not.toContain('Explore View')
  })

  it('filters Sidebar items based on USER and MEMBER roles', async () => {
    const authStore = useAuthStore()
    authStore.setSession('valid-token', {
      id: 'u-1',
      name: 'Sokha',
      email: 'user@cookshare.itc.kh',
      role: 'USER',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/explore')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    await wrapper.get('button[aria-label="Expand sidebar"]').trigger('click')
    const sidebar = wrapper.get('aside[aria-label="Sidebar navigation"]')
    expect(sidebar.text()).toContain('Explore View')
    expect(sidebar.text()).toContain('Saved Recipes')
    expect(sidebar.text()).toContain('Profile & Settings')
    expect(sidebar.text()).not.toContain('My Recipes')
    expect(sidebar.text()).not.toContain('User Table')

    authStore.setSession('valid-token', {
      id: 'u-3',
      name: 'Chef Dara',
      email: 'member@cookshare.itc.kh',
      role: 'MEMBER',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    })
    await flushPromises()

    expect(sidebar.text()).toContain('Saved Recipes')
    expect(sidebar.text()).toContain('My Recipes')
    expect(sidebar.text()).toContain('Notifications')
    expect(sidebar.text()).not.toContain('User Table')
  })

  it('resolves modular public, user, member, and admin child routes with tiered access', () => {
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })

    const explore = testRouter.resolve('/explore')
    const recipeDetail = testRouter.resolve('/recipes/r-1')
    const chefProfile = testRouter.resolve('/chefs/u-1')
    expect(explore.name).toBe('explore')
    expect(explore.meta.requiresAuth).toBeUndefined()
    expect(recipeDetail.name).toBe('recipe-detail')
    expect(chefProfile.name).toBe('chef-profile')

    const saved = testRouter.resolve('/saved')
    const settingsInfo = testRouter.resolve('/settings/info')
    expect(saved.name).toBe('saved-recipes')
    expect(saved.meta.roles).toEqual(['USER', 'MEMBER', 'ADMIN'])
    expect(settingsInfo.name).toBe('settings-info')
    expect(settingsInfo.meta.requiresAuth).toBe(true)
    expect(settingsInfo.meta.roles).toEqual(['USER', 'MEMBER', 'ADMIN'])
    expect(testRouter.resolve('/settings/security').name).toBe('settings-security')
    expect(testRouter.resolve('/settings/settings').name).toBe('settings-account')

    const memberRecipes = testRouter.resolve('/member/recipes')
    const memberNotifications = testRouter.resolve('/member/notifications')
    expect(memberRecipes.name).toBe('member-recipes')
    expect(memberRecipes.meta.roles).toEqual(['MEMBER', 'ADMIN'])
    expect(memberNotifications.name).toBe('member-notifications')
    expect(memberNotifications.meta.roles).toEqual(['MEMBER', 'ADMIN'])

    const adminUsers = testRouter.resolve('/admin/users')
    expect(adminUsers.name).toBe('admin-users')
    expect(adminUsers.meta.roles).toEqual(['ADMIN'])
    expect(testRouter.resolve('/admin/recipes').meta.roles).toEqual(['ADMIN'])
    expect(testRouter.resolve('/admin/reports').meta.roles).toEqual(['ADMIN'])
    expect(testRouter.resolve('/admin/terminal').meta.roles).toEqual(['ADMIN'])
  })
})
