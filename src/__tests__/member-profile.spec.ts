import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import MemberProfilePage from '@/pages/public/MemberProfilePage.vue'
import { invalidateCache } from '@/hooks/useQueryCache'
import { routes } from '@/router'
import { publicApiService } from '@/services/public.service'
import { userApiService } from '@/services/user.service'
import { useAuthStore } from '@/stores/auth'

function makeChefRecipe(id: string, title: string, categoryName = 'Main Course', favoriteCount = 14) {
  return {
    id,
    title,
    description: `Prepared ${title}`,
    cookingTimeMinutes: 35,
    difficulty: 'MEDIUM' as const,
    imageUrl: `/api/v1/file/foods/${id}.jpg`,
    status: 'PUBLISHED' as const,
    categoryId: `cat-${categoryName.toLowerCase()}`,
    authorId: 'chef-1',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    averageRating: 4.8,
    reviewCount: 6,
    favoriteCount,
    isFavorited: false,
    category: { id: `cat-${categoryName.toLowerCase()}`, name: categoryName, description: null },
    author: {
      id: 'chef-1',
      name: 'Chef Sokha',
      role: 'MEMBER' as const,
      avatarUrl: '/api/v1/file/users/chef-1.jpg',
    },
    ingredients: [],
    steps: [],
    tags: [{ id: 'tag-1', name: 'Traditional' }],
  }
}

describe('MemberProfilePage Redesign', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    invalidateCache()
    setActivePinia(createPinia())
  })

  it('renders banner header, overlapping portrait, stats, tabs, recipe showcase cards, and pagination', async () => {
    useAuthStore().setSession('user-token', {
      id: 'viewer-1',
      name: 'Nary',
      email: 'nary@cookshare.itc.kh',
      role: 'USER',
    })

    let isFollowing = false
    vi.spyOn(publicApiService, 'getChefProfile').mockImplementation(async () => ({
      id: 'chef-1',
      name: 'Chef Sokha',
      role: 'MEMBER',
      avatarUrl: '/api/v1/file/users/chef-1.jpg',
      recipeCount: 2,
      followerCount: isFollowing ? 2 : 1,
      followingCount: 1,
      createdAt: '2026-11-15T00:00:00Z',
    }))
    vi.spyOn(publicApiService, 'getChefFollowers').mockImplementation(async () =>
      isFollowing
        ? [
            {
              id: 'u-2',
              followerId: 'u-2',
              name: 'Bopha',
              role: 'USER',
              follower: { id: 'u-2', name: 'Bopha', role: 'USER' },
            },
            {
              id: 'viewer-1',
              followerId: 'viewer-1',
              name: 'Nary',
              role: 'USER',
              follower: { id: 'viewer-1', name: 'Nary', role: 'USER' },
            },
          ]
        : [
            {
              id: 'u-2',
              followerId: 'u-2',
              name: 'Bopha',
              role: 'USER',
              follower: { id: 'u-2', name: 'Bopha', role: 'USER' },
            },
          ],
    )
    vi.spyOn(publicApiService, 'getChefFollowing').mockResolvedValue([
      {
        id: 'chef-2',
        followingId: 'chef-2',
        name: 'Chef Dara',
        role: 'MEMBER',
        following: { id: 'chef-2', name: 'Chef Dara', role: 'MEMBER' },
      },
    ])

    let page2Calls = 0
    let rejectPage2!: (reason?: unknown) => void
    let resolvePage2!: (value: {
      items: ReturnType<typeof makeChefRecipe>[]
      meta: {
        totalItems: number
        page: number
        limit: number
        totalPages: number
        hasPrev: boolean
        hasNext: boolean
      }
    }) => void

    const listSpy = vi
      .spyOn(publicApiService, 'listRecipes')
      .mockImplementation((params) => {
        if ((params?.page ?? 1) === 1) {
          return Promise.resolve({
            items: [makeChefRecipe('r-1', 'Samlor Korkor', 'Main Course', 25)],
            meta: {
              totalItems: 2,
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
            rejectPage2 = reject
          })
        }
        return new Promise((resolve) => {
          resolvePage2 = resolve
        })
      })

    const followSpy = vi
      .spyOn(userApiService, 'toggleFollowChef')
      .mockImplementation(async () => {
        isFollowing = !isFollowing
        return { following: isFollowing }
      })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/chefs/chef-1')
    await testRouter.isReady()

    const wrapper = mount(MemberProfilePage, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    // Identity header + stats + Explore-style RecipeCard rendering
    expect(wrapper.text()).toContain('Chef Sokha')
    expect(wrapper.text()).toContain('CHEF')
    expect(wrapper.text()).toContain('Followers')
    expect(wrapper.text()).toContain('Following')
    expect(wrapper.text()).toContain('Saves')
    expect(wrapper.text()).toContain('25')

    const firstCard = wrapper.get('article')
    expect(firstCard.text()).toContain('Samlor Korkor')
    expect(firstCard.text()).toContain('35 mins')
    expect(firstCard.text()).toContain('MEDIUM')
    expect(firstCard.attributes('style')).toContain('--card-enter-delay: 0ms')

    // Trigger page 2 -> shows Explore-style load-more skeletons, then Retry pill on error
    const loadMoreBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Load More Recipes'))
    expect(loadMoreBtn).toBeDefined()
    await loadMoreBtn!.trigger('click')

    const loadMoreSkeleton = wrapper.get('[aria-label="Loading more recipes"]')
    expect(loadMoreSkeleton.findAll('[aria-hidden="true"]')).toHaveLength(3)
    expect(wrapper.text()).toContain('Loading more recipes...')

    rejectPage2(new Error('Network offline'))
    await flushPromises()

    const retryBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'Retry')
    expect(retryBtn).toBeDefined()
    await retryBtn!.trigger('click')

    resolvePage2({
      items: [makeChefRecipe('r-2', 'Nom Banh Chok', 'Breakfast', 15)],
      meta: {
        totalItems: 2,
        page: 2,
        limit: 12,
        totalPages: 2,
        hasPrev: true,
        hasNext: false,
      },
    })
    await flushPromises()

    expect(listSpy).toHaveBeenCalledWith(
      expect.objectContaining({ authorId: 'chef-1', page: 2, limit: 12 }),
    )
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(wrapper.text()).toContain('Nom Banh Chok')
    expect(wrapper.text()).toContain('New recipes are coming soon!')
    expect(wrapper.text()).toContain('40')

    // Follow button toggles cleanly
    const followBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'Follow')
    expect(followBtn).toBeDefined()
    await followBtn!.trigger('click')
    await flushPromises()
    expect(followSpy).toHaveBeenCalledWith('chef-1')
    expect(wrapper.findAll('button').find((b) => b.text().trim() === 'Following')).toBeDefined()

    // Tabs switch cleanly between About, Followers, and Following
    const aboutTab = wrapper.findAll('nav button').find((b) => b.text().trim() === 'About')
    await aboutTab!.trigger('click')
    expect(wrapper.text()).toContain('About Chef Sokha')
    expect(wrapper.text()).toContain('#Traditional')

    const followersTab = wrapper
      .findAll('nav button')
      .find((b) => b.text().includes('Followers'))
    await followersTab!.trigger('click')
    expect(wrapper.text()).toContain('Bopha')

    wrapper.unmount()
  })
})
