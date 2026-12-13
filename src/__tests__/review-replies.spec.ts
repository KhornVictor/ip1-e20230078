import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import RecipeDetailPage from '@/pages/public/RecipeDetailPage.vue'
import { routes } from '@/router'
import { useAuthStore } from '@/stores/auth'
import { invalidateCache } from '@/hooks/useQueryCache'
import { publicApiService } from '@/services/public.service'
import { userApiService } from '@/services/user.service'
import type { CleanRecipeView, ReviewItem } from '@/api/types'

function makeRecipe(): CleanRecipeView {
  return {
    id: 'r-thread-1',
    title: 'Samlor Korko',
    description: 'Traditional green kroeung soup',
    cookingTimeMinutes: 45,
    difficulty: 'MEDIUM',
    imageUrl: null,
    status: 'PUBLISHED',
    categoryId: 'c-1',
    authorId: 'chef-1',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    averageRating: 4.5,
    reviewCount: 2,
    favoriteCount: 3,
    isFavorited: false,
    category: { id: 'c-1', name: 'Soup', description: null },
    author: { id: 'chef-1', name: 'Chef Sokha', role: 'MEMBER' },
    ingredients: [{ id: 'ing-1', name: 'Kroeung', quantity: 2, unit: 'tbsp' }],
    steps: [{ id: 'st-1', stepNumber: 1, instruction: 'Simmer gently.' }],
    tags: [{ id: 't-1', name: 'Khmer' }],
  }
}

describe('Recipe Comments & Unary Replies', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    invalidateCache()
    setActivePinia(createPinia())
    useAuthStore().setSession('user-token', {
      id: 'u-1',
      name: 'Nary',
      email: 'nary@cookshare.itc.kh',
      role: 'USER',
    })
    vi.spyOn(publicApiService, 'listCategories').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listTags').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listRecipes').mockResolvedValue({
      items: [],
      meta: { totalItems: 0, page: 1, limit: 6, totalPages: 1, hasPrev: false, hasNext: false },
    })
    vi.spyOn(publicApiService, 'getChefProfile').mockResolvedValue({
      id: 'chef-1',
      name: 'Chef Sokha',
      role: 'MEMBER',
      recipeCount: 1,
      followerCount: 0,
      followingCount: 0,
    })
    vi.spyOn(publicApiService, 'getChefFollowers').mockResolvedValue([])
    vi.spyOn(publicApiService, 'getChefFollowing').mockResolvedValue([])
  })

  it('supports multiple comments per user, nested unary replies, and owner deletion', async () => {
    const recipe = makeRecipe()
    let threadItems: ReviewItem[] = [
      {
        id: 'rev-1',
        rating: 4,
        comment: 'Loved the kroeung aroma!',
        userId: 'u-1',
        recipeId: recipe.id,
        parentId: null,
        createdAt: '2026-12-10T00:00:00Z',
        updatedAt: '2026-12-10T00:00:00Z',
        reviewer: { id: 'u-1', name: 'Nary', role: 'USER' },
        replies: [
          {
            id: 'reply-1',
            rating: null,
            comment: 'Glad you liked it!',
            userId: 'chef-1',
            recipeId: recipe.id,
            parentId: 'rev-1',
            createdAt: '2026-12-11T00:00:00Z',
            updatedAt: '2026-12-11T00:00:00Z',
            reviewer: { id: 'chef-1', name: 'Chef Sokha', role: 'MEMBER' },
            replies: [],
          },
        ],
      },
    ]

    vi.spyOn(publicApiService, 'getRecipe').mockResolvedValue(recipe)
    vi.spyOn(publicApiService, 'getRecipeReviews').mockImplementation(() =>
      Promise.resolve({
        recipeId: recipe.id,
        averageRating: 4.5,
        reviewCount: 2,
        commentCount: threadItems.reduce(
          (acc, item) => acc + 1 + (item.replies?.length ?? 0),
          0,
        ),
        items: threadItems,
      }),
    )

    const submitSpy = vi
      .spyOn(userApiService, 'upsertReview')
      .mockImplementation(async (_recipeId, payload) => {
        if (payload.parentId === 'reply-1') {
          const newReply: ReviewItem = {
            id: 'reply-2',
            rating: null,
            comment: payload.comment ?? null,
            userId: 'u-1',
            recipeId: recipe.id,
            parentId: 'reply-1',
            createdAt: '2026-12-12T00:00:00Z',
            updatedAt: '2026-12-12T00:00:00Z',
            reviewer: { id: 'u-1', name: 'Nary', role: 'USER' },
            replies: [],
          }
          threadItems = threadItems.map((root) =>
            root.id === 'rev-1'
              ? {
                  ...root,
                  replies: (root.replies ?? []).map((child) =>
                    child.id === 'reply-1'
                      ? { ...child, replies: [...(child.replies ?? []), newReply] }
                      : child,
                  ),
                }
              : root,
          )
          return newReply
        }

        const created: ReviewItem = {
          id: 'rev-2',
          rating: payload.rating ?? null,
          comment: payload.comment ?? null,
          userId: 'u-1',
          recipeId: recipe.id,
          parentId: null,
          createdAt: '2026-12-12T01:00:00Z',
          updatedAt: '2026-12-12T01:00:00Z',
          reviewer: { id: 'u-1', name: 'Nary', role: 'USER' },
          replies: [],
        }
        threadItems = [created, ...threadItems]
        return created
      })

    const deleteSpy = vi
      .spyOn(userApiService, 'deleteReview')
      .mockImplementation(async (_recipeId, reviewId) => {
        threadItems = threadItems.filter((item) => item.id !== reviewId)
        return { deleted: true, id: reviewId }
      })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push(`/recipes/${recipe.id}`)
    await testRouter.isReady()

    const wrapper = mount(RecipeDetailPage, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Comment (2)')
    expect(wrapper.text()).toContain('Loved the kroeung aroma!')
    expect(wrapper.text()).toContain('Glad you liked it!')
    expect(wrapper.text()).toContain('Chef')

    // Default is 0 stars (no rating) with no reset button until user selects a star
    expect(wrapper.find('button[aria-label="Reset rating"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Post Comment')

    // Selecting a star activates rating and reveals the X reset button
    await wrapper.get('button[aria-label="Rate 4 stars"]').trigger('click')
    expect(wrapper.text()).toContain('Post Review')
    const resetBtn = wrapper.get('button[aria-label="Reset rating"]')
    await resetBtn.trigger('click')
    expect(wrapper.find('button[aria-label="Reset rating"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Post Comment')

    // Post a second comment without rating from the same user (default 0 stars)
    await wrapper.get('textarea').setValue('Made it a second time with crispy pork!')
    await wrapper
      .findAll('form')
      .find((f) => f.text().includes('Post Comment'))!
      .trigger('submit')
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledWith(recipe.id, {
      rating: null,
      comment: 'Made it a second time with crispy pork!',
      parentId: null,
    })
    expect(wrapper.text()).toContain('Made it a second time with crispy pork!')

    // Reply to Chef Sokha's reply (nested unary reply)
    const replyButtons = wrapper.findAll('button').filter((b) => b.text().trim() === 'Reply')
    expect(replyButtons.length).toBeGreaterThanOrEqual(3)
    await replyButtons[2]!.trigger('click')
    const replyBox = wrapper.get('textarea[placeholder*="Reply to Chef Sokha"]')
    await replyBox.setValue('Thank you Chef!')
    await wrapper
      .findAll('form')
      .find((f) => f.text().includes('Post Reply'))!
      .trigger('submit')
    await flushPromises()

    expect(submitSpy).toHaveBeenCalledWith(recipe.id, {
      rating: null,
      comment: 'Thank you Chef!',
      parentId: 'reply-1',
    })
    expect(wrapper.text()).toContain('Thank you Chef!')

    // Owner can delete their own comment (Nary owns rev-2, rev-1, reply-2, but not Chef Sokha's reply-1)
    const deleteButtons = wrapper.findAll('button[aria-label="Delete comment"]')
    expect(deleteButtons).toHaveLength(3)
    await deleteButtons[0]!.trigger('click')
    await flushPromises()

    expect(deleteSpy).toHaveBeenCalledWith(recipe.id, 'rev-2')
    expect(wrapper.text()).not.toContain('Made it a second time with crispy pork!')

    wrapper.unmount()
  })
})

describe('RecipeDetailPage More Recipes Explore-style Feed', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    invalidateCache()
    setActivePinia(createPinia())
    useAuthStore().setSession('user-token', {
      id: 'u-1',
      name: 'Nary',
      email: 'nary@cookshare.itc.kh',
      role: 'USER',
    })
    vi.spyOn(publicApiService, 'getChefProfile').mockResolvedValue({
      id: 'chef-1',
      name: 'Chef Sokha',
      role: 'MEMBER',
      recipeCount: 1,
      followerCount: 0,
      followingCount: 0,
    })
    vi.spyOn(publicApiService, 'getChefFollowers').mockResolvedValue([])
    vi.spyOn(publicApiService, 'getChefFollowing').mockResolvedValue([])
  })

  it('loads all catalog recipes incrementally without a 5-card limit, supports retry, and preserves state on silent actions', async () => {
    const baseRecipe = makeRecipe()
    const makeCandidate = (idx: number, categoryName = 'Grill'): CleanRecipeView => ({
      ...baseRecipe,
      id: `r-feed-${idx}`,
      title: `Feed Recipe ${idx}`,
      categoryId: `cat-${idx % 3}`,
      category: { id: `cat-${idx % 3}`, name: categoryName, description: null },
      author: { id: `chef-${idx}`, name: `Chef ${idx}`, role: 'MEMBER' },
      ingredients: [],
      steps: [],
      tags: [],
    })

    const page1Items = [
      baseRecipe,
      ...Array.from({ length: 12 }, (_, idx) =>
        makeCandidate(idx + 1, idx % 2 === 0 ? 'Grill' : 'Dessert'),
      ),
    ]

    let resolvePage2!: (value: {
      items: CleanRecipeView[]
      meta: {
        totalItems: number
        page: number
        limit: number
        totalPages: number
        hasPrev: boolean
        hasNext: boolean
      }
    }) => void
    let rejectRetryOnce!: (reason?: unknown) => void
    let page2Calls = 0

    vi.spyOn(publicApiService, 'getRecipe').mockResolvedValue(baseRecipe)
    vi.spyOn(publicApiService, 'getRecipeReviews').mockResolvedValue({
      recipeId: baseRecipe.id,
      averageRating: 4.5,
      reviewCount: 2,
      commentCount: 0,
      items: [],
    })
    vi.spyOn(publicApiService, 'listCategories').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listTags').mockResolvedValue([])

    const listSpy = vi
      .spyOn(publicApiService, 'listRecipes')
      .mockImplementation((params) => {
        if ((params?.page ?? 1) === 1) {
          return Promise.resolve({
            items: page1Items,
            meta: {
              totalItems: 15,
              page: 1,
              limit: 12,
              totalPages: 2,
              hasPrev: false,
              hasNext: true,
            },
          })
        }
        page2Calls += 1
        if (page2Calls === 1) {
          return new Promise((_resolve, reject) => {
            rejectRetryOnce = reject
          })
        }
        return new Promise((resolve) => {
          resolvePage2 = resolve
        })
      })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push(`/recipes/${baseRecipe.id}`)
    await testRouter.isReady()

    const wrapper = mount(RecipeDetailPage, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 12, sort: 'latest' }),
    )
    expect(listSpy.mock.calls[0]?.[0]?.categoryId).toBeUndefined()

    const sidebar = wrapper.get('aside')
    const sidebarTitles = () =>
      sidebar.findAll('p').map((node) => node.text().trim())

    expect(sidebar.text()).toContain('More Recipes')
    // Current recipe is excluded while all 12 page-1 candidates are rendered once (no 5-card slice or duplication)
    expect(sidebarTitles()).not.toContain(baseRecipe.title)
    for (let i = 1; i <= 12; i += 1) {
      expect(sidebarTitles()).toContain(`Feed Recipe ${i}`)
    }
    expect(sidebarTitles().filter((t) => t === 'Feed Recipe 1')).toHaveLength(1)

    // Scrolling near bottom of the sidebar container triggers page 2 load
    const scrollBox = sidebar.get('div.overflow-y-auto')
    Object.defineProperty(scrollBox.element, 'clientHeight', { value: 400, configurable: true })
    Object.defineProperty(scrollBox.element, 'scrollHeight', { value: 900, configurable: true })
    Object.defineProperty(scrollBox.element, 'scrollTop', { value: 420, configurable: true })
    await scrollBox.trigger('scroll')

    expect(sidebar.find('[aria-label="Loading more recipes"]').exists()).toBe(true)
    expect(sidebar.text()).toContain('Loading more recipes...')

    rejectRetryOnce(new Error('Network error'))
    await flushPromises()

    const retryBtn = sidebar.findAll('button').find((b) => b.text().includes('Retry loading more'))
    expect(retryBtn).toBeDefined()

    // Retry page 2 with an overlapping item (r-feed-12) and two new items
    await retryBtn!.trigger('click')
    resolvePage2({
      items: [makeCandidate(12, 'Dessert'), makeCandidate(13, 'Noodles'), makeCandidate(14, 'Soup')],
      meta: {
        totalItems: 15,
        page: 2,
        limit: 12,
        totalPages: 2,
        hasPrev: true,
        hasNext: false,
      },
    })
    await flushPromises()

    expect(sidebar.text()).toContain('14')
    expect(sidebarTitles()).toContain('Feed Recipe 13')
    expect(sidebarTitles()).toContain('Feed Recipe 14')
    expect(sidebarTitles().filter((t) => t === 'Feed Recipe 12')).toHaveLength(1)
    expect(sidebar.text()).toContain('New recipes are coming soon!')
    expect(listSpy.mock.calls.filter(([params]) => !params?.authorId)).toHaveLength(3)

    wrapper.unmount()
  })
})
