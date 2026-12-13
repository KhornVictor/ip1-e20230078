import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/App.vue'
import { invalidateCache } from '@/hooks/useQueryCache'
import { routes } from '@/router'
import { publicApiService } from '@/services/public.service'
import { useAuthStore } from '@/stores/auth'

const sampleRecipesPayload = {
  items: [
    {
      id: 'r-explore-1',
      title: 'Fish Amok',
      description: 'Steamed coconut fish curry',
      cookingTimeMinutes: 35,
      difficulty: 'MEDIUM' as const,
      imageUrl: null,
      status: 'PUBLISHED' as const,
      categoryId: 'c-1',
      authorId: 'chef-1',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      averageRating: 4.8,
      reviewCount: 4,
      favoriteCount: 10,
      isFavorited: false,
      category: { id: 'c-1', name: 'Main Course', description: null },
      author: { id: 'chef-1', name: 'Chef Sokha', role: 'MEMBER' as const },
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
}

describe('ExplorePage scroll-down Login/Register pop-up', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    invalidateCache()
    setActivePinia(createPinia())
    localStorage.clear()
    vi.spyOn(publicApiService, 'listCategories').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listTags').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listRecipes').mockResolvedValue(sampleRecipesPayload)
  })

  it('pops up Login and Register prompt when a PUBLIC user scrolls down, hides at top, dismisses cleanly, and navigates', async () => {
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

    expect(wrapper.find('[aria-label="Account sign in prompt"]').exists()).toBe(false)

    const scrollContainer = wrapper.get('.thin-scrollbar')
    const scrollEl = scrollContainer.element as HTMLElement
    Object.defineProperty(scrollEl, 'clientHeight', { value: 600, configurable: true })
    Object.defineProperty(scrollEl, 'scrollHeight', { value: 1600, configurable: true })
    Object.defineProperty(scrollEl, 'scrollTop', {
      value: 180,
      writable: true,
      configurable: true,
    })

    await scrollContainer.trigger('scroll')
    await flushPromises()

    const popup = wrapper.get('[aria-label="Account sign in prompt"]')
    const loginBtn = popup.findAll('button').find((b) => b.text().trim() === 'Login')
    const registerBtn = popup.findAll('button').find((b) => b.text().trim() === 'Register')
    expect(loginBtn).toBeDefined()
    expect(registerBtn).toBeDefined()

    // Scrolling back to top hides the prompt again
    scrollEl.scrollTop = 10
    await scrollContainer.trigger('scroll')
    await flushPromises()
    expect(wrapper.find('[aria-label="Account sign in prompt"]').exists()).toBe(false)

    // Trying to wheel down over ExplorePage triggers the prompt again
    wrapper.get('main > div').element.dispatchEvent(
      new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 }),
    )
    await flushPromises()
    const popupAfterWheel = wrapper.get('[aria-label="Account sign in prompt"]')

    // Clicking Register navigates to /register
    const registerAction = popupAfterWheel
      .findAll('button')
      .find((b) => b.text().trim() === 'Register')!
    await registerAction.trigger('click')
    await vi.waitFor(() => {
      expect(testRouter.currentRoute.value.path).toBe('/register')
    })

    wrapper.unmount()
  })

  it('navigates to /login with query redirect when searched, and stays hidden after dismissal', async () => {
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/explore?q=amok')
    await testRouter.isReady()

    const wrapper = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    const scrollContainer = wrapper.get('.thin-scrollbar')
    const scrollEl = scrollContainer.element as HTMLElement
    Object.defineProperty(scrollEl, 'scrollTop', {
      value: 200,
      writable: true,
      configurable: true,
    })
    await scrollContainer.trigger('scroll')
    await flushPromises()

    const popup = wrapper.get('[aria-label="Account sign in prompt"]')
    await popup.get('button[aria-label="Dismiss sign in prompt"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[aria-label="Account sign in prompt"]').exists()).toBe(false)

    // Further downward scrolling respects dismissal
    scrollEl.scrollTop = 450
    await scrollContainer.trigger('scroll')
    await flushPromises()
    expect(wrapper.find('[aria-label="Account sign in prompt"]').exists()).toBe(false)

    // Fresh mount navigates to /login preserving query redirect
    wrapper.unmount()

    const wrapper2 = mount(App, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()
    const scroll2 = wrapper2.get('.thin-scrollbar')
    Object.defineProperty(scroll2.element, 'scrollTop', {
      value: 200,
      writable: true,
      configurable: true,
    })
    await scroll2.trigger('scroll')
    await flushPromises()

    const loginBtn = wrapper2
      .get('[aria-label="Account sign in prompt"]')
      .findAll('button')
      .find((b) => b.text().trim() === 'Login')!
    await loginBtn.trigger('click')
    await flushPromises()
    expect(testRouter.currentRoute.value.path).toBe('/login')
    expect(testRouter.currentRoute.value.query.redirect).toBe('/explore?q=amok')

    wrapper2.unmount()
  })

  it('never displays the auth pop-up when already authenticated', async () => {
    useAuthStore().setSession('user-token', {
      id: 'u-1',
      name: 'Nary',
      email: 'nary@cookshare.itc.kh',
      role: 'USER',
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

    const scrollContainer = wrapper.get('.thin-scrollbar')
    Object.defineProperty(scrollContainer.element, 'scrollTop', {
      value: 320,
      writable: true,
      configurable: true,
    })
    await scrollContainer.trigger('scroll')
    wrapper.get('main > div').element.dispatchEvent(
      new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 160 }),
    )
    await flushPromises()

    expect(wrapper.find('[aria-label="Account sign in prompt"]').exists()).toBe(false)
    wrapper.unmount()
  })
})
