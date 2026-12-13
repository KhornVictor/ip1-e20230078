import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import SavedRecipesPage from '@/pages/user/SavedRecipesPage.vue'
import { routes } from '@/router'
import { useAuthStore } from '@/stores/auth'
import { invalidateCache } from '@/hooks/useQueryCache'
import { userApiService } from '@/services/user.service'
import type { CleanRecipeView } from '@/api/types'

function makeSavedRecipe(overrides: Partial<CleanRecipeView> = {}): CleanRecipeView {
  return {
    id: 'r-1',
    title: 'Matcha Chiffon Cake',
    description: 'Light Kyoto matcha sponge cake',
    cookingTimeMinutes: 45,
    difficulty: 'MEDIUM',
    imageUrl: '/api/v1/file/foods/seed-food-001.jpg',
    status: 'PUBLISHED',
    categoryId: 'c-1',
    authorId: 'chef-1',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    averageRating: 4.9,
    reviewCount: 4,
    favoriteCount: 12,
    isFavorited: true,
    category: { id: 'c-1', name: 'Dessert', description: null },
    author: {
      id: 'chef-1',
      name: 'Chef Sokha',
      role: 'MEMBER',
      avatarUrl: '/api/v1/file/users/seed-user-001.jpg',
      avatarFileId: 'file-user-1',
    },
    ingredients: [{ id: 'ing-1', name: 'Matcha', quantity: 15, unit: 'g' }],
    steps: [{ id: 'st-1', stepNumber: 1, instruction: 'Whisk egg whites.' }],
    tags: [{ id: 't-1', name: 'Matcha' }],
    ...overrides,
  }
}

describe('SavedRecipesPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    invalidateCache()
    setActivePinia(createPinia())
    const authStore = useAuthStore()
    authStore.setSession('user-token', {
      id: 'u-1',
      name: 'Nary',
      email: 'nary@cookshare.itc.kh',
      role: 'USER',
    })
  })

  it('renders ExplorePage-style skeleton, category/drawer filters, cards, and removes bookmarks cleanly', async () => {
    const cake = makeSavedRecipe()
    const amok = makeSavedRecipe({
      id: 'r-2',
      title: 'Fish Amok',
      description: 'Steamed coconut fish curry',
      cookingTimeMinutes: 25,
      difficulty: 'EASY',
      categoryId: 'c-2',
      category: { id: 'c-2', name: 'Main Course', description: null },
      tags: [{ id: 't-2', name: 'Khmer' }],
    })

    let resolveFavs!: (value: CleanRecipeView[]) => void
    const pendingFavs = new Promise<CleanRecipeView[]>((resolve) => {
      resolveFavs = resolve
    })

    vi.spyOn(userApiService, 'listFavorites').mockReturnValueOnce(pendingFavs)
    const toggleSpy = vi
      .spyOn(userApiService, 'toggleFavorite')
      .mockResolvedValue({ favorited: false, favoriteCount: 11 })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/saved')
    await testRouter.isReady()

    const wrapper = mount(SavedRecipesPage, {
      global: { plugins: [testRouter] },
    })

    expect(wrapper.get('[aria-label="Loading saved recipes"]').exists()).toBe(true)

    // Mix nested backend favorite wrapper shape and flat recipe view
    resolveFavs([
      {
        userId: 'u-1',
        recipeId: cake.id,
        createdAt: '2026-12-10T00:00:00Z',
        recipe: cake,
      } as unknown as CleanRecipeView,
      amok,
    ])
    await flushPromises()

    expect(wrapper.find('[aria-label="Loading saved recipes"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('2 Saved')
    expect(wrapper.findAll('article')).toHaveLength(2)

    // Category strip filters cards
    const dessertBtn = wrapper.findAll('button').find((b) => b.text() === 'Dessert')
    expect(dessertBtn).toBeDefined()
    await dessertBtn!.trigger('click')
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.text()).toContain('Matcha Chiffon Cake')

    // Open filter drawer and filter by search query
    const drawerBtn = wrapper.get('button[aria-label="Toggle saved filters menu"]')
    await drawerBtn.trigger('click')
    expect(wrapper.text()).toContain('#Matcha')

    await wrapper.get('button[aria-label="Toggle saved filters menu"]').trigger('click')
    await wrapper.findAll('button').find((b) => b.text() === 'All Categories')!.trigger('click')
    expect(wrapper.findAll('article')).toHaveLength(2)

    await wrapper.get('button[aria-label="Toggle saved filters menu"]').trigger('click')
    await wrapper.get('input[aria-label="Filter saved recipes"]').setValue('Amok')
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.text()).toContain('Fish Amok')

    // Clear filters brings back all cards
    await wrapper.findAll('button').find((b) => b.text().includes('Clear Filters'))!.trigger('click')
    expect(wrapper.findAll('article')).toHaveLength(2)

    // Removing bookmark uses #badge button without navigating away
    const pushSpy = vi.spyOn(testRouter, 'push')
    await wrapper.get('button[aria-label="Remove Fish Amok from saved recipes"]').trigger('click')
    await flushPromises()

    expect(toggleSpy).toHaveBeenCalledWith('r-2')
    expect(pushSpy).not.toHaveBeenCalled()
    expect(wrapper.findAll('article')).toHaveLength(1)
    expect(wrapper.text()).toContain('1 Saved')

    wrapper.unmount()
  })

  it('shows retry on error and empty state when user has no saved recipes', async () => {
    vi.spyOn(userApiService, 'listFavorites')
      .mockRejectedValueOnce(new Error('Database offline'))
      .mockResolvedValueOnce([])

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/saved')
    await testRouter.isReady()

    const wrapper = mount(SavedRecipesPage, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Database offline')
    await wrapper.findAll('button').find((b) => b.text() === 'Retry')!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('You have not saved any recipes yet.')
    expect(wrapper.text()).toContain('Discover Recipes')
    wrapper.unmount()
  })
})
