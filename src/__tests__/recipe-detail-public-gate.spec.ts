import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import RecipeDetail from '@/components/ui/recipe/RecipeDetail.vue'
import RecipeDetailPage from '@/pages/public/RecipeDetailPage.vue'
import { invalidateCache } from '@/hooks/useQueryCache'
import { routes } from '@/router'
import { publicApiService } from '@/services/public.service'
import { useAuthStore } from '@/stores/auth'

const sampleRecipe = {
  id: 'r-public-1',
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
  averageRating: 4.9,
  reviewCount: 4,
  favoriteCount: 12,
  isFavorited: false,
  category: { id: 'c-1', name: 'Main Course', description: null },
  author: { id: 'chef-1', name: 'Chef Sokha', role: 'MEMBER' as const },
  ingredients: [{ id: 'ing-1', name: 'Fish fillet', quantity: 300, unit: 'g' }],
  steps: [{ id: 'st-1', stepNumber: 1, instruction: 'Steam in banana leaves.' }],
  tags: [{ id: 't-1', name: 'Khmer' }],
}

describe('RecipeDetail Public Blur-In Auth Gate', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    invalidateCache()
    setActivePinia(createPinia())
  })

  it('blurs recipe content and renders centered Login Required gate when role is PUBLIC', async () => {
    const wrapper = mount(RecipeDetail, {
      props: {
        recipe: sampleRecipe,
        authorName: 'Chef Sokha',
        categoryName: 'Main Course',
        ingredients: sampleRecipe.ingredients,
        steps: sampleRecipe.steps,
        reviews: [],
        favoriteCount: 12,
        isSaved: false,
        isFollowing: false,
        role: 'PUBLIC',
        showComments: false,
      },
    })

    const blurredContent = wrapper.get('.public-blur-content')
    expect(blurredContent.classes()).toContain('blur-md')
    expect(blurredContent.attributes('aria-hidden')).toBe('true')

    const gate = wrapper.get('[aria-label="Login required to view recipe"]')
    expect(gate.text()).toContain('Login Required')
    const loginBtn = gate.findAll('button').find((b) => b.text().trim() === 'Login')
    const registerBtn = gate.findAll('button').find((b) => b.text().trim() === 'Register')
    expect(loginBtn).toBeDefined()
    expect(registerBtn).toBeDefined()

    await loginBtn!.trigger('click')
    await registerBtn!.trigger('click')
    expect(wrapper.emitted('openAuth')).toEqual([['login'], ['register']])

    wrapper.unmount()
  })

  it('does not blur or show auth gate when viewer is authenticated', () => {
    const wrapper = mount(RecipeDetail, {
      props: {
        recipe: sampleRecipe,
        authorName: 'Chef Sokha',
        categoryName: 'Main Course',
        ingredients: sampleRecipe.ingredients,
        steps: sampleRecipe.steps,
        reviews: [],
        favoriteCount: 12,
        isSaved: false,
        isFollowing: false,
        role: 'USER',
        showComments: true,
      },
    })

    expect(wrapper.find('.public-blur-content').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Login required to view recipe"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows only blurry skeleton, login label, and Login button on RecipeDetailPage when unauthenticated', async () => {
    const getRecipeSpy = vi.spyOn(publicApiService, 'getRecipe').mockResolvedValue(sampleRecipe)
    const listRecipesSpy = vi.spyOn(publicApiService, 'listRecipes').mockResolvedValue({
      items: [sampleRecipe],
      meta: { totalItems: 1, page: 1, limit: 12, totalPages: 1, hasPrev: false, hasNext: false },
    })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push(`/recipes/${sampleRecipe.id}`)
    await testRouter.isReady()

    const wrapper = mount(RecipeDetailPage, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(useAuthStore().currentRole).toBe('PUBLIC')
    // Unauthenticated visitors never fetch private recipe details or render More Recipes sidebar
    expect(getRecipeSpy).not.toHaveBeenCalled()
    expect(listRecipesSpy).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Fish Amok')
    expect(wrapper.text()).not.toContain('More Recipes')

    const blurredSkeleton = wrapper.get('.public-skeleton-blur')
    expect(blurredSkeleton.classes()).toContain('blur-md')
    expect(blurredSkeleton.attributes('aria-hidden')).toBe('true')

    const gate = wrapper.get('[aria-label="Login required to view recipe"]')
    expect(gate.text()).toContain('Please login to view this recipe.')
    const buttons = gate.findAll('button')
    expect(buttons).toHaveLength(1)
    expect(buttons[0]!.text().trim()).toBe('Login')

    await buttons[0]!.trigger('click')
    await vi.waitFor(() => {
      expect(testRouter.currentRoute.value.path).toBe('/login')
    })
    expect(testRouter.currentRoute.value.query.redirect).toBe(`/recipes/${sampleRecipe.id}`)

    wrapper.unmount()
  })
})
