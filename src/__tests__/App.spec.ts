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
})
