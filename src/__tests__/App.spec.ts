import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '../App.vue'
import { routes } from '../router'
import { useAuthStore } from '../stores/auth'
import { useNotification } from '../composables/useNotification'
import { invalidateCache } from '../hooks/useQueryCache'
import { publicApiService } from '../services/public.service'
import { userApiService } from '../services/user.service'
import { adminApiService } from '../services/admin.service'

describe('App Router & 4-Role Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    invalidateCache()
    setActivePinia(createPinia())
    useAuthStore().hydrated = true
    useNotification().dismiss()
    vi.spyOn(userApiService, 'listFavorites').mockResolvedValue([])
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

  it('renders 12 cards initially, loads 12 more on scroll, and caches all cards in localStorage', async () => {
    const makeBatch = (page: number) =>
      Array.from({ length: 12 }, (_, idx) => {
        const n = (page - 1) * 12 + idx + 1
        return {
          id: `r-${n}`,
          title: `Recipe ${n}`,
          description: `Homemade dish ${n}`,
          cookingTimeMinutes: 20,
          difficulty: 'EASY' as const,
          imageUrl: null,
          status: 'PUBLISHED' as const,
          categoryId: 'c-1',
          authorId: 'u-1',
          createdAt: '2026-11-28T00:00:00Z',
          updatedAt: '2026-11-28T00:00:00Z',
          averageRating: 4.5,
          reviewCount: 4,
          favoriteCount: 8,
          isFavorited: false,
          category: { id: 'c-1', name: 'Main Course', description: null },
          author: { id: 'u-1', name: 'Chef Sokha', role: 'MEMBER' as const },
          ingredients: [],
          steps: [],
          tags: [],
        }
      })

    const listSpy = vi
      .spyOn(publicApiService, 'listRecipes')
      .mockResolvedValueOnce({
        items: makeBatch(1),
        meta: {
          totalItems: 36,
          page: 1,
          limit: 12,
          totalPages: 3,
          hasPrev: false,
          hasNext: true,
        },
      })
      .mockResolvedValueOnce({
        items: makeBatch(2),
        meta: {
          totalItems: 36,
          page: 2,
          limit: 12,
          totalPages: 3,
          hasPrev: true,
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

    expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ page: 1, limit: 12 }))
    expect(wrapper.findAll('article')).toHaveLength(12)

    const scrollContainer = wrapper.get('.thin-scrollbar')
    const scrollEl = scrollContainer.element as HTMLElement
    Object.defineProperty(scrollEl, 'clientHeight', { value: 600, configurable: true })
    Object.defineProperty(scrollEl, 'scrollHeight', { value: 1800, configurable: true })
    Object.defineProperty(scrollEl, 'scrollTop', {
      value: 1000,
      writable: true,
      configurable: true,
    })

    await scrollContainer.trigger('scroll')
    await flushPromises()

    expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 12 }))
    expect(wrapper.findAll('article')).toHaveLength(24)

    const feedCacheKey = Object.keys(window.localStorage).find((k) =>
      k.startsWith('cookshare:cache:recipes:explore-feed:'),
    )
    expect(feedCacheKey).toBeDefined()
    const cachedRaw = window.localStorage.getItem(feedCacheKey!)
    expect(cachedRaw).toContain('Recipe 24')

    wrapper.unmount()

    const callCountBeforeRemount = listSpy.mock.calls.length
    const remounted = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(remounted.findAll('article')).toHaveLength(24)
    expect(listSpy.mock.calls.length).toBe(callCountBeforeRemount)
    remounted.unmount()
  })

  it('scrolls to top via CookShare and Back to top on /explore, and redirects from other routes', async () => {
    const authStore = useAuthStore()
    authStore.setSession('valid-token', {
      id: 'u-1',
      name: 'Sokha',
      email: 'user@cookshare.itc.kh',
      role: 'USER',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    })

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
        totalItems: 1,
        page: 1,
        limit: 12,
        totalPages: 1,
        hasPrev: false,
        hasNext: false,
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

    const mainEl = wrapper.get('main').element as HTMLElement
    vi.spyOn(mainEl, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 1000,
      bottom: 600,
      width: 1000,
      height: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    })

    const feedScroll = wrapper.get('.thin-scrollbar')
    const feedEl = feedScroll.element as HTMLElement
    const bottomEdgeBlur = wrapper.get('[data-scroll-edge="bottom"]')

    expect(wrapper.find('[data-scroll-edge="top"]').exists()).toBe(false)
    expect(bottomEdgeBlur.classes()).toContain('opacity-0')
    expect(bottomEdgeBlur.classes()).toContain('duration-300')

    Object.defineProperty(feedEl, 'clientHeight', { value: 600, configurable: true })
    Object.defineProperty(feedEl, 'scrollHeight', { value: 920, configurable: true })
    Object.defineProperty(feedEl, 'scrollTop', {
      value: 0,
      writable: true,
      configurable: true,
    })

    const dispatchWheel = async (deltaY: number, clientX: number) => {
      feedEl.dispatchEvent(
        new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY, clientX }),
      )
      await flushPromises()
    }

    await dispatchWheel(-80, 250)
    expect(bottomEdgeBlur.classes()).toContain('opacity-0')

    feedEl.scrollTop = 120
    await dispatchWheel(80, 500)
    expect(bottomEdgeBlur.classes()).toContain('opacity-0')

    feedEl.scrollTop = 320
    await feedScroll.trigger('scroll')
    await dispatchWheel(40, 250)
    expect(bottomEdgeBlur.classes()).toContain('opacity-100')
    expect(bottomEdgeBlur.classes()).toContain('duration-0')
    expect(bottomEdgeBlur.attributes('style')).toContain('--edge-x: 25.0%')
    const softScaleMatch = bottomEdgeBlur.attributes('style')?.match(/scaleY\(([^)]+)\)/)
    const softScale = Number(softScaleMatch?.[1] ?? 0)

    await dispatchWheel(160, 600)
    expect(bottomEdgeBlur.attributes('style')).toContain('--edge-x: 60.0%')
    const strongScaleMatch = bottomEdgeBlur.attributes('style')?.match(/scaleY\(([^)]+)\)/)
    const strongScale = Number(strongScaleMatch?.[1] ?? 0)
    expect(strongScale).toBeGreaterThan(softScale)

    const cookShareBtn = wrapper.get('header').findAll('button').find((b) => b.text() === 'CookShare')
    expect(cookShareBtn).toBeDefined()
    await cookShareBtn!.trigger('click')
    expect(feedEl.scrollTop).toBe(0)

    await testRouter.push('/saved')
    await flushPromises()
    expect(testRouter.currentRoute.value.path).toBe('/saved')

    await cookShareBtn!.trigger('click')
    await flushPromises()
    expect(testRouter.currentRoute.value.path).toBe('/explore')
    wrapper.unmount()
  })

  it('shows initial and load-more skeletons without flashing empty state and displays recipes safely', async () => {
    let resolvePage1!: (value: Awaited<ReturnType<typeof publicApiService.listRecipes>>) => void
    let resolvePage2!: (value: Awaited<ReturnType<typeof publicApiService.listRecipes>>) => void
    let resolveFiltered!: (value: Awaited<ReturnType<typeof publicApiService.listRecipes>>) => void

    const page1Promise = new Promise<Awaited<ReturnType<typeof publicApiService.listRecipes>>>(
      (res) => {
        resolvePage1 = res
      },
    )
    const page2Promise = new Promise<Awaited<ReturnType<typeof publicApiService.listRecipes>>>(
      (res) => {
        resolvePage2 = res
      },
    )
    const filteredPromise = new Promise<Awaited<ReturnType<typeof publicApiService.listRecipes>>>(
      (res) => {
        resolveFiltered = res
      },
    )

    const authStore = useAuthStore()
    authStore.setSession('valid-token', {
      id: 'u-1',
      name: 'Sokha',
      email: 'user@cookshare.itc.kh',
      role: 'USER',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    })

    vi.spyOn(publicApiService, 'listCategories').mockResolvedValue([
      { id: 'c-1', name: 'Main Course', description: null },
    ])
    vi.spyOn(publicApiService, 'listTags').mockResolvedValue([
      { id: 't-1', name: 'Quick' },
    ])

    const makeItems = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, idx) => ({
        id: `${prefix}-${idx + 1}`,
        title: `Dish ${prefix} ${idx + 1}`,
        description: idx === 0 ? '   ' : `Recipe notes ${idx + 1}`,
        cookingTimeMinutes: 25,
        difficulty: 'EASY' as const,
        imageUrl: null,
        status: 'PUBLISHED' as const,
        categoryId: 'c-1',
        authorId: 'u-1',
        createdAt: '2026-11-28T00:00:00Z',
        updatedAt: '2026-11-28T00:00:00Z',
        averageRating: '4.7' as unknown as number,
        reviewCount: idx === 0 ? 5 : 0,
        favoriteCount: 3,
        isFavorited: false,
        category: { id: 'c-1', name: 'Main Course', description: null },
        author: { id: 'u-1', name: 'Chef Sokha', role: 'MEMBER' as const },
        ingredients: [],
        steps: [],
        tags: [],
      }))

    vi.spyOn(publicApiService, 'listRecipes')
      .mockReturnValueOnce(page1Promise)
      .mockReturnValueOnce(page2Promise)
      .mockReturnValueOnce(filteredPromise)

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

    const initialSkeletonGrid = wrapper.get('[aria-label="Loading recipes"]')
    expect(initialSkeletonGrid.findAll('[aria-hidden="true"]')).toHaveLength(12)
    expect(wrapper.text()).not.toContain('No recipes match your current filters.')

    resolvePage1({
      items: makeItems('p1', 12),
      meta: {
        totalItems: 24,
        page: 1,
        limit: 12,
        totalPages: 2,
        hasPrev: false,
        hasNext: true,
      },
    })
    await flushPromises()

    expect(wrapper.find('[aria-label="Loading recipes"]').exists()).toBe(false)
    const cardsAfterP1 = wrapper.findAll('article')
    expect(cardsAfterP1).toHaveLength(12)
    expect(cardsAfterP1[0]?.text()).toContain('4.7')
    expect(cardsAfterP1[0]?.text()).toContain('Homemade recipe shared by the CookShare community.')
    expect(cardsAfterP1[1]?.text()).toContain('New')

    const scrollContainer = wrapper.get('.thin-scrollbar')
    const scrollEl = scrollContainer.element as HTMLElement
    Object.defineProperty(scrollEl, 'clientHeight', { value: 600, configurable: true })
    Object.defineProperty(scrollEl, 'scrollHeight', { value: 1800, configurable: true })
    Object.defineProperty(scrollEl, 'scrollTop', {
      value: 1000,
      writable: true,
      configurable: true,
    })

    await scrollContainer.trigger('scroll')
    await flushPromises()

    const loadMoreGrid = wrapper.get('[aria-label="Loading more recipes"]')
    expect(loadMoreGrid.findAll('[aria-hidden="true"]')).toHaveLength(3)
    expect(wrapper.findAll('article')).toHaveLength(12)

    resolvePage2({
      items: makeItems('p2', 12),
      meta: {
        totalItems: 24,
        page: 2,
        limit: 12,
        totalPages: 2,
        hasPrev: true,
        hasNext: false,
      },
    })
    await flushPromises()

    expect(wrapper.find('[aria-label="Loading more recipes"]').exists()).toBe(false)
    expect(wrapper.findAll('article')).toHaveLength(24)

    const mainCourseBtn = wrapper.findAll('button').find((b) => b.text() === 'Main Course')
    expect(mainCourseBtn).toBeDefined()
    await mainCourseBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.findAll('article')).toHaveLength(0)
    expect(wrapper.get('[aria-label="Loading recipes"]').exists()).toBe(true)

    resolveFiltered({
      items: [],
      meta: {
        totalItems: 0,
        page: 1,
        limit: 12,
        totalPages: 1,
        hasPrev: false,
        hasNext: false,
      },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('No recipes match your current filters.')
    wrapper.unmount()
  })

  it('shows a retry state on initial load error and recovers cleanly on retry', async () => {
    vi.spyOn(publicApiService, 'listTags').mockRejectedValue(new Error('Tags offline'))
    vi.spyOn(publicApiService, 'listRecipes')
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce({
        items: [
          {
            id: 'r-retry',
            title: 'Recovered Noodle Soup',
            description: 'Loaded after retry',
            cookingTimeMinutes: 30,
            difficulty: 'MEDIUM',
            imageUrl: null,
            status: 'PUBLISHED',
            categoryId: 'c-1',
            authorId: 'u-1',
            createdAt: '2026-11-28T00:00:00Z',
            updatedAt: '2026-11-28T00:00:00Z',
            averageRating: 4.9,
            reviewCount: 6,
            favoriteCount: 10,
            isFavorited: false,
            category: { id: 'c-1', name: 'Soup', description: null },
            author: { id: 'u-1', name: 'Chef Sokha', role: 'MEMBER' },
            ingredients: [],
            steps: [],
            tags: [],
          },
        ],
        meta: {
          totalItems: 1,
          page: 1,
          limit: 12,
          totalPages: 1,
          hasPrev: false,
          hasNext: false,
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

    expect(wrapper.text()).toContain('Network unavailable')
    expect(wrapper.text()).not.toContain('No recipes match your current filters.')

    const retryBtn = wrapper.findAll('button').find((b) => b.text() === 'Retry')
    expect(retryBtn).toBeDefined()
    await retryBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.get('article').text()).toContain('Recovered Noodle Soup')
    wrapper.unmount()
  })

  it('renders RecipeDetailPage in a responsive 2-column grid with sidebar and working edit modal', async () => {
    const authStore = useAuthStore()
    authStore.setSession('valid-token', {
      id: 'chef-1',
      name: 'Chef Sokha',
      email: 'chef@cookshare.itc.kh',
      role: 'MEMBER',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    })

    const detailRecipe = {
      id: 'r-detail-1',
      title: 'Samlor Korkor',
      description: 'Traditional roasted rice vegetable stew',
      cookingTimeMinutes: 45,
      difficulty: 'MEDIUM' as const,
      imageUrl: null,
      status: 'PUBLISHED' as const,
      categoryId: 'c-1',
      authorId: 'chef-1',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
      averageRating: 4.9,
      reviewCount: 3,
      favoriteCount: 15,
      isFavorited: false,
      category: { id: 'c-1', name: 'Soup', description: null },
      author: { id: 'chef-1', name: 'Chef Sokha', role: 'MEMBER' as const },
      ingredients: [{ id: 'ing-1', name: 'Kroeung', quantity: 2, unit: 'tbsp' }],
      steps: [{ id: 'st-1', stepNumber: 1, instruction: 'Simmer slowly.' }],
      tags: [{ id: 't-1', name: 'Traditional' }],
    }

    vi.spyOn(publicApiService, 'getRecipe').mockResolvedValueOnce(detailRecipe)
    vi.spyOn(publicApiService, 'getRecipeReviews').mockResolvedValueOnce({
      recipeId: 'r-detail-1',
      averageRating: 4.9,
      reviewCount: 1,
      reviews: [
        {
          id: 'rev-1',
          rating: 5,
          comment: 'Rich flavor!',
          recipeId: 'r-detail-1',
          userId: 'u-2',
          createdAt: '2026-11-29T00:00:00Z',
          updatedAt: '2026-11-29T00:00:00Z',
          user: { id: 'u-2', name: 'Dara', role: 'USER' },
        },
      ],
    })
    vi.spyOn(publicApiService, 'listRecipes').mockResolvedValueOnce({
      items: [
        detailRecipe,
        {
          ...detailRecipe,
          id: 'r-related-2',
          title: 'Nom Banh Chok',
          cookingTimeMinutes: 30,
          averageRating: 4.6,
          reviewCount: 2,
        },
      ],
      meta: {
        totalItems: 2,
        page: 1,
        limit: 6,
        totalPages: 1,
        hasPrev: false,
        hasNext: false,
      },
    })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/recipes/r-detail-1')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    const gridWrapper = wrapper.get('main section > div.grid')
    expect(gridWrapper.classes()).toContain('lg:grid-cols-4')
    expect(wrapper.html()).not.toContain('{{ props.class }}')

    const primaryDetailEl = gridWrapper.find('.lg\\:col-span-3')
    expect(primaryDetailEl.exists()).toBe(true)
    expect(primaryDetailEl.text()).toContain('Samlor Korkor')

    const sidebarEl = gridWrapper.get('aside')
    expect(sidebarEl.classes()).toContain('lg:col-span-1')
    expect(sidebarEl.text()).toContain('More Recipes')
    expect(sidebarEl.text()).toContain('Nom Banh Chok')
    expect(sidebarEl.text()).not.toContain('Samlor Korkor')

    const editBtn = wrapper.findAll('button').find((b) => b.text() === 'Edit')
    expect(editBtn).toBeDefined()
    await editBtn!.trigger('click')
    await flushPromises()

    const modalOverlay = wrapper.get('.fixed.inset-0.z-50')
    expect(modalOverlay.text()).toContain('Edit Recipe')
    wrapper.unmount()
  })

  it('handles Save, Follow, Report, Review, Hide, and Delete action buttons cleanly on RecipeDetailPage without toast pointer lock', async () => {
    const authStore = useAuthStore()
    authStore.setSession('admin-token', {
      id: 'admin-1',
      name: 'Admin Sok',
      email: 'admin@cookshare.itc.kh',
      role: 'ADMIN',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
    })

    const baseRecipe = {
      id: 'r-action-1',
      title: 'Kuy Teav',
      description: 'Pork broth rice noodle soup',
      cookingTimeMinutes: 40,
      difficulty: 'MEDIUM' as const,
      imageUrl: null,
      status: 'PUBLISHED' as const,
      categoryId: 'c-1',
      authorId: 'chef-2',
      createdAt: '2026-11-28T00:00:00Z',
      updatedAt: '2026-11-28T00:00:00Z',
      averageRating: 4.5,
      reviewCount: 1,
      favoriteCount: 5,
      isFavorited: false,
      category: { id: 'c-1', name: 'Noodles', description: null },
      author: { id: 'chef-2', name: 'Chef Vanna', role: 'MEMBER' as const },
      ingredients: [{ id: 'ing-1', name: 'Noodles', quantity: 200, unit: 'g' }],
      steps: [{ id: 'st-1', stepNumber: 1, instruction: 'Simmer broth.' }],
      tags: [],
    }

    let currentRecipe = { ...baseRecipe }
    vi.spyOn(adminApiService, 'getRecipe').mockImplementation(() => Promise.resolve({ ...currentRecipe }))
    vi.spyOn(publicApiService, 'getRecipeReviews').mockResolvedValue({
      recipeId: 'r-action-1',
      averageRating: 4.5,
      reviewCount: 1,
      items: [
        {
          id: 'rev-backend-1',
          rating: 5,
          comment: 'Authentic flavor',
          recipeId: 'r-action-1',
          userId: 'u-9',
          createdAt: '2026-11-29T00:00:00Z',
          updatedAt: '2026-11-29T00:00:00Z',
          reviewer: { id: 'u-9', name: 'Bopha', role: 'USER' },
        },
      ],
    })
    vi.spyOn(publicApiService, 'getChefProfile').mockResolvedValue({
      id: 'chef-2',
      name: 'Chef Vanna',
      role: 'MEMBER',
      recipeCount: 2,
      followerCount: 1,
      followingCount: 0,
    })
    vi.spyOn(publicApiService, 'getChefFollowers').mockResolvedValue([
      { id: 'admin-1', name: 'Admin Sok', role: 'ADMIN', followedAt: '2026-11-30T00:00:00Z' },
    ])
    vi.spyOn(publicApiService, 'getChefFollowing').mockResolvedValue([])
    vi.spyOn(adminApiService, 'listRecipes').mockResolvedValue({
      items: [baseRecipe],
      meta: { totalItems: 1, page: 1, limit: 6, totalPages: 1, hasPrev: false, hasNext: false },
    })

    const toggleFavSpy = vi.spyOn(userApiService, 'toggleFavorite').mockImplementation(() => {
      currentRecipe = { ...currentRecipe, isFavorited: true, favoriteCount: 6 }
      return Promise.resolve({ recipeId: 'r-action-1', favorited: true, favoriteCount: 6 })
    })
    const toggleFollowSpy = vi
      .spyOn(userApiService, 'toggleFollowChef')
      .mockResolvedValue({ following: false })
    const reportSpy = vi
      .spyOn(userApiService, 'reportRecipe')
      .mockResolvedValue({ id: 'rep-1', status: 'PENDING' })
    const hideSpy = vi.spyOn(adminApiService, 'updateRecipeStatus').mockImplementation((_id, status) => {
      currentRecipe = { ...currentRecipe, status }
      return Promise.resolve({ ...currentRecipe })
    })
    const deleteSpy = vi
      .spyOn(adminApiService, 'deleteRecipe')
      .mockResolvedValue({ deleted: true, id: 'r-action-1' })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/recipes/r-action-1')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    // Ensure hidden toast overlay does not stretch full-height or block pointer events
    const toastContainer = wrapper.get('.fixed.right-1.z-10000')
    expect(toastContainer.classes()).not.toContain('bottom-1')
    expect(toastContainer.get('div').classes()).toContain('pointer-events-none')

    // Backend review shape (items + reviewer) and follower shape (id) both render properly
    expect(wrapper.text()).toContain('Bopha')
    expect(wrapper.text()).toContain('Authentic flavor')
    const followBtn = wrapper.findAll('button').find((b) => b.text() === 'Following')
    expect(followBtn).toBeDefined()

    await followBtn!.trigger('click')
    await flushPromises()
    expect(toggleFollowSpy).toHaveBeenCalledWith('chef-2')
    expect(wrapper.findAll('button').find((b) => b.text() === 'Follow')).toBeDefined()

    const saveBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'Save')
    expect(saveBtn).toBeDefined()
    await saveBtn!.trigger('click')
    await flushPromises()
    expect(toggleFavSpy).toHaveBeenCalledWith('r-action-1')
    expect(wrapper.findAll('button').find((b) => b.text().trim() === 'Saved')).toBeDefined()

    const reportBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'Report')
    expect(reportBtn).toBeDefined()
    await reportBtn!.trigger('click')
    await flushPromises()
    const reportInput = wrapper.get('input[placeholder*="unsafe instructions"]')
    await reportInput.setValue('Misleading ingredients')
    await wrapper.get('form button[type="submit"]').trigger('submit')
    await flushPromises()
    expect(reportSpy).toHaveBeenCalledWith('r-action-1', { reason: 'Misleading ingredients' })

    const hideBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'Hide')
    expect(hideBtn).toBeDefined()
    await hideBtn!.trigger('click')
    await flushPromises()
    expect(hideSpy).toHaveBeenCalledWith('r-action-1', 'HIDDEN')
    expect(wrapper.findAll('button').find((b) => b.text().trim() === 'Publish')).toBeDefined()

    const deleteBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'Delete')
    expect(deleteBtn).toBeDefined()
    await deleteBtn!.trigger('click')
    await flushPromises()
    expect(deleteSpy).toHaveBeenCalledWith('r-action-1')
    expect(testRouter.currentRoute.value.path).toBe('/explore')
    wrapper.unmount()
  })
})
