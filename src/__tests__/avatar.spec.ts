import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import ButtonImage from '@/components/ui/button/ButtonImage.vue'
import AppNavbar from '@/components/ui/navigation/AppNavbar.vue'
import Sidebar from '@/components/ui/navigation/Sidebar.vue'
import RecipeCard from '@/components/ui/card/RecipeCard.vue'
import PersonalInfoPage from '@/pages/account/PersonalInfoPage.vue'
import ProfileLayoutPage from '@/pages/account/ProfileLayoutPage.vue'
import RecipeDetailPage from '@/pages/public/RecipeDetailPage.vue'
import MemberProfilePage from '@/pages/public/MemberProfilePage.vue'
import AdminUsersPage from '@/pages/admin/AdminUsersPage.vue'
import { routes } from '@/router'
import { useAuthStore } from '@/stores/auth'
import { invalidateCache } from '@/hooks/useQueryCache'
import { publicApiService } from '@/services/public.service'
import { userApiService } from '@/services/user.service'
import { adminApiService } from '@/services/admin.service'
import type { AuthUser, CleanRecipeView } from '@/api/types'

function makeRecipe(overrides: Partial<CleanRecipeView> = {}): CleanRecipeView {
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
    isFavorited: false,
    category: { id: 'c-1', name: 'Dessert', description: null },
    author: {
      id: 'chef-1',
      name: 'Chef Sokha',
      role: 'MEMBER',
      avatarUrl: '/api/v1/file/users/seed-user-001.jpg',
      avatarFileId: 'file-user-1',
    },
    ingredients: [{ id: 'ing-1', name: 'Matcha', quantity: 15, unit: 'g' }],
    steps: [{ id: 'st-1', stepNumber: 1, instruction: 'Whisk egg whites to soft peaks.' }],
    tags: [{ id: 't-1', name: 'Matcha' }],
    ...overrides,
  }
}

describe('User Avatar Support', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    invalidateCache()
    setActivePinia(createPinia())
    useAuthStore().hydrated = true
    vi.spyOn(userApiService, 'listFavorites').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listCategories').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listTags').mockResolvedValue([])
    vi.spyOn(publicApiService, 'listRecipes').mockResolvedValue({
      items: [],
      meta: { totalItems: 0, page: 1, limit: 6, totalPages: 1, hasPrev: false, hasNext: false },
    })
  })

  it('UserAvatar renders image src and falls back to initials or icon on error', async () => {
    const withImage = mount(UserAvatar, {
      props: {
        src: '/api/v1/file/users/seed-user-001.jpg',
        name: 'Chef Sokha',
        size: 'lg',
      },
    })

    const img = withImage.get('img')
    expect(img.attributes('src')).toBe('/api/v1/file/users/seed-user-001.jpg')
    expect(img.attributes('alt')).toBe('Chef Sokha avatar')

    await img.trigger('error')
    expect(withImage.find('img').exists()).toBe(false)
    expect(withImage.text()).toBe('CS')

    const singleWord = mount(UserAvatar, {
      props: {
        src: null,
        name: 'Vanna',
      },
    })
    expect(singleWord.text()).toBe('VA')

    const anonymous = mount(UserAvatar, {
      props: {
        src: null,
        name: '',
      },
    })
    expect(anonymous.find('svg').exists()).toBe(true)
  })

  it('PersonalInfoPage validates, uploads, previews, and removes avatar while syncing authStore', async () => {
    const authStore = useAuthStore()
    const initialUser: AuthUser = {
      id: 'u-1',
      name: 'Sokha',
      email: 'sokha@cookshare.itc.kh',
      role: 'MEMBER',
      avatarFileId: null,
      avatarUrl: null,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    }
    authStore.setSession('member-token', initialUser)

    vi.spyOn(userApiService, 'getProfile').mockResolvedValue({ ...initialUser })
    const uploadSpy = vi.spyOn(userApiService, 'uploadAvatar').mockResolvedValue({
      file: {
        id: 'file-user-99',
        filename: 'file-user-99.png',
        originalName: 'avatar.png',
        category: 'users',
        mimetype: 'image/png',
        size: 1200,
        url: '/api/v1/file/users/file-user-99.png',
        uploadedById: 'u-1',
        createdAt: '2026-12-10T00:00:00Z',
      },
      user: {
        ...initialUser,
        avatarFileId: 'file-user-99',
        avatarUrl: '/api/v1/file/users/file-user-99.png',
      },
    })
    const removeSpy = vi.spyOn(userApiService, 'removeAvatar').mockResolvedValue({
      ...initialUser,
      avatarFileId: null,
      avatarUrl: null,
    })

    const wrapper = mount(PersonalInfoPage)
    await flushPromises()

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('Upload Photo')

    const fileInput = wrapper.get('input[type="file"]')

    // Reject non-image file client-side
    const invalidFile = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    Object.defineProperty(fileInput.element, 'files', {
      value: [invalidFile],
      configurable: true,
    })
    await fileInput.trigger('change')
    expect(wrapper.text()).toContain('JPG, PNG, WEBP, or GIF')
    expect(uploadSpy).not.toHaveBeenCalled()

    // Reject oversized (> 5 MB) file client-side
    const hugeFile = new File(['x'], 'huge.png', { type: 'image/png' })
    Object.defineProperty(hugeFile, 'size', { value: 6 * 1024 * 1024 })
    Object.defineProperty(fileInput.element, 'files', {
      value: [hugeFile],
      configurable: true,
    })
    await fileInput.trigger('change')
    expect(wrapper.text()).toContain('5 MB or smaller')
    expect(uploadSpy).not.toHaveBeenCalled()

    // Upload valid image
    const validFile = new File([new Uint8Array(64)], 'avatar.png', { type: 'image/png' })
    Object.defineProperty(fileInput.element, 'files', {
      value: [validFile],
      configurable: true,
    })
    await fileInput.trigger('change')
    await flushPromises()

    expect(uploadSpy).toHaveBeenCalledWith(validFile)
    expect(wrapper.get('img').attributes('src')).toBe('/api/v1/file/users/file-user-99.png')
    expect(authStore.user?.avatarUrl).toBe('/api/v1/file/users/file-user-99.png')
    expect(authStore.user?.avatarFileId).toBe('file-user-99')
    expect(wrapper.text()).toContain('Change Photo')

    // Remove uploaded avatar
    const removeBtn = wrapper.findAll('button').find((b) => b.text().includes('Remove Photo'))
    expect(removeBtn).toBeDefined()
    await removeBtn!.trigger('click')
    await flushPromises()

    expect(removeSpy).toHaveBeenCalledOnce()
    expect(wrapper.find('img').exists()).toBe(false)
    expect(authStore.user?.avatarUrl).toBeNull()
    expect(authStore.user?.avatarFileId).toBeNull()
    wrapper.unmount()
  })

  it('AppNavbar, Sidebar, and ProfileLayoutPage display user avatar and route to /settings/*', async () => {
    const authStore = useAuthStore()
    authStore.setSession('member-token', {
      id: 'u-1',
      name: 'Sokha Chan',
      email: 'sokha@cookshare.itc.kh',
      role: 'MEMBER',
      avatarUrl: '/api/v1/file/users/seed-user-001.jpg',
      avatarFileId: 'seed-user-001',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    })

    const navbar = mount(AppNavbar, {
      attachTo: document.body,
      props: {
        searchQuery: '',
        activePath: '/settings/info',
        role: 'MEMBER',
        userId: 'u-1',
        userName: 'Sokha Chan',
        userEmail: 'sokha@cookshare.itc.kh',
        userAvatar: '/api/v1/file/users/seed-user-001.jpg',
      },
    })

    const profileBtn = navbar.get('button[aria-label="Sokha Chan Profile"]')
    expect(profileBtn.classes()).toContain('rounded-full')
    expect(profileBtn.classes()).toContain('overflow-hidden')
    expect(profileBtn.classes()).toContain('p-0')
    expect(profileBtn.attributes('aria-expanded')).toBe('false')
    expect(profileBtn.get('span').classes()).toContain('w-full')
    expect(profileBtn.get('span').classes()).toContain('h-full')
    expect(profileBtn.get('img').attributes('src')).toBe('/api/v1/file/users/seed-user-001.jpg')
    expect(navbar.find('[role="menu"]').exists()).toBe(false)

    // Clicking the avatar button toggles the YouTube-style profile popup
    await profileBtn.trigger('click')
    expect(profileBtn.attributes('aria-expanded')).toBe('true')
    const menu = navbar.get('[role="menu"]')
    expect(menu.text()).toContain('Sokha Chan')
    expect(menu.text()).toContain('sokha@cookshare.itc.kh')
    expect(menu.text()).toContain('View your profile')
    expect(menu.text()).toContain('Personal Information')
    expect(menu.text()).toContain('Personal Settings')
    expect(menu.text()).toContain('Sign out')

    // View your profile routes to /chefs/:id and closes the menu
    const viewProfileBtn = menu.findAll('button').find((b) => b.text().includes('View your profile'))
    expect(viewProfileBtn).toBeDefined()
    await viewProfileBtn!.trigger('click')
    expect(navbar.emitted('navigate')?.[0]).toEqual(['/chefs/u-1'])
    expect(navbar.find('[role="menu"]').exists()).toBe(false)

    // Reopen, toggle theme, and close on Escape
    await profileBtn.trigger('click')
    const appearanceBtn = navbar
      .get('[role="menu"]')
      .findAll('button')
      .find((b) => b.text().includes('Appearance:'))
    expect(appearanceBtn).toBeDefined()
    await appearanceBtn!.trigger('click')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    await appearanceBtn!.trigger('click')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(navbar.find('[role="menu"]').exists()).toBe(false)

    // Reopen and sign out from popup
    await profileBtn.trigger('click')
    const signOutBtn = navbar
      .get('[role="menu"]')
      .findAll('button')
      .find((b) => b.text().includes('Sign out'))
    await signOutBtn!.trigger('click')
    expect(navbar.emitted('logout')).toHaveLength(1)
    expect(navbar.find('[role="menu"]').exists()).toBe(false)

    navbar.unmount()

    const sidebar = mount(Sidebar, {
      props: {
        activePath: '/settings/info',
        role: 'MEMBER',
        expanded: true,
        userName: 'Sokha Chan',
        userAvatar: '/api/v1/file/users/seed-user-001.jpg',
      },
    })
    const settingsBtn = sidebar.get('button[aria-label="Profile & Settings"]')
    expect(settingsBtn.get('img').attributes('src')).toBe('/api/v1/file/users/seed-user-001.jpg')
    expect(settingsBtn.text()).toContain('Profile & Settings')
    sidebar.unmount()

    vi.spyOn(userApiService, 'getProfile').mockResolvedValue({ ...authStore.user! })
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/settings/info')
    await testRouter.isReady()
    const pushSpy = vi.spyOn(testRouter, 'push')

    const profileLayout = mount(ProfileLayoutPage, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(profileLayout.get('aside img').attributes('src')).toBe(
      '/api/v1/file/users/seed-user-001.jpg',
    )
    const settingsNavBtn = profileLayout
      .findAll('aside nav button')
      .find((b) => b.text().includes('Personal Settings'))
    expect(settingsNavBtn).toBeDefined()
    await settingsNavBtn!.trigger('click')
    expect(pushSpy).toHaveBeenCalledWith('/settings/settings')
    profileLayout.unmount()
  })

  it('RecipeCard and RecipeDetailPage display author and reviewer avatars', async () => {
    const recipe = makeRecipe()

    const card = mount(RecipeCard, {
      props: {
        recipe,
        authorName: recipe.author!.name,
        categoryName: recipe.category!.name,
        rating: '4.9',
      },
    })
    expect(card.get('img[alt="Chef Sokha avatar"]').attributes('src')).toBe(
      '/api/v1/file/users/seed-user-001.jpg',
    )
    card.unmount()

    useAuthStore().setSession('viewer-token', {
      id: 'viewer-1',
      name: 'Nary',
      email: 'nary@cookshare.itc.kh',
      role: 'USER',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    })
    vi.spyOn(publicApiService, 'getRecipe').mockResolvedValue(recipe)
    vi.spyOn(publicApiService, 'getRecipeReviews').mockResolvedValue({
      recipeId: recipe.id,
      averageRating: 4.9,
      reviewCount: 1,
      items: [
        {
          id: 'rev-1',
          rating: 5,
          comment: 'Rich matcha aroma',
          recipeId: recipe.id,
          userId: 'u-2',
          createdAt: '2026-12-05T00:00:00Z',
          updatedAt: '2026-12-05T00:00:00Z',
          reviewer: {
            id: 'u-2',
            name: 'Bopha',
            role: 'USER',
            avatarUrl: '/api/v1/file/users/seed-user-002.jpg',
          },
        },
      ],
    })
    vi.spyOn(publicApiService, 'getChefProfile').mockResolvedValue({
      id: 'chef-1',
      name: 'Chef Sokha',
      role: 'MEMBER',
      avatarUrl: '/api/v1/file/users/seed-user-001.jpg',
      avatarFileId: 'file-user-1',
      recipeCount: 1,
      followerCount: 0,
      followingCount: 0,
    })
    vi.spyOn(publicApiService, 'getChefFollowers').mockResolvedValue([])
    vi.spyOn(publicApiService, 'getChefFollowing').mockResolvedValue([])

    const detailRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await detailRouter.push('/recipes/r-1')
    await detailRouter.isReady()

    const detailPage = mount(RecipeDetailPage, {
      global: { plugins: [detailRouter] },
    })
    await flushPromises()

    expect(detailPage.get('img[alt="Chef Sokha avatar"]').attributes('src')).toBe(
      '/api/v1/file/users/seed-user-001.jpg',
    )
    expect(detailPage.get('img[alt="Bopha avatar"]').attributes('src')).toBe(
      '/api/v1/file/users/seed-user-002.jpg',
    )
    detailPage.unmount()
  })

  it('MemberProfilePage and AdminUsersPage display user avatars', async () => {
    const recipe = makeRecipe()

    vi.spyOn(publicApiService, 'getChefProfile').mockResolvedValue({
      id: 'chef-1',
      name: 'Chef Sokha',
      role: 'MEMBER',
      avatarUrl: '/api/v1/file/users/seed-user-001.jpg',
      avatarFileId: 'file-user-1',
      recipeCount: 1,
      followerCount: 1,
      followingCount: 1,
    })
    vi.spyOn(publicApiService, 'getChefFollowers').mockResolvedValue([
      {
        id: 'u-2',
        followerId: 'u-2',
        name: 'Bopha',
        role: 'USER',
        avatarUrl: '/api/v1/file/users/seed-user-002.jpg',
        createdAt: '2026-12-05T00:00:00Z',
        follower: {
          id: 'u-2',
          name: 'Bopha',
          role: 'USER',
          avatarUrl: '/api/v1/file/users/seed-user-002.jpg',
        },
      },
    ])
    vi.spyOn(publicApiService, 'getChefFollowing').mockResolvedValue([
      {
        id: 'chef-3',
        followingId: 'chef-3',
        name: 'Chef Dara',
        role: 'MEMBER',
        avatarUrl: '/api/v1/file/users/seed-user-003.jpg',
        createdAt: '2026-12-06T00:00:00Z',
        following: {
          id: 'chef-3',
          name: 'Chef Dara',
          role: 'MEMBER',
          avatarUrl: '/api/v1/file/users/seed-user-003.jpg',
        },
      },
    ])
    vi.spyOn(publicApiService, 'listRecipes').mockResolvedValue({
      items: [recipe],
      meta: { totalItems: 1, page: 1, limit: 6, totalPages: 1, hasPrev: false, hasNext: false },
    })

    const chefRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await chefRouter.push('/chefs/chef-1')
    await chefRouter.isReady()

    const chefPage = mount(MemberProfilePage, {
      global: { plugins: [chefRouter] },
    })
    await flushPromises()

    expect(chefPage.findAll('img[alt="Chef Sokha avatar"]').length).toBeGreaterThanOrEqual(2)
    expect(chefPage.get('img[alt="Bopha avatar"]').attributes('src')).toBe(
      '/api/v1/file/users/seed-user-002.jpg',
    )
    expect(chefPage.get('img[alt="Chef Dara avatar"]').attributes('src')).toBe(
      '/api/v1/file/users/seed-user-003.jpg',
    )
    chefPage.unmount()

    vi.spyOn(adminApiService, 'listUsers').mockResolvedValue({
      items: [
        {
          id: 'chef-4',
          name: 'Chef Maly',
          email: 'maly@cookshare.itc.kh',
          role: 'MEMBER',
          avatarUrl: '/api/v1/file/users/seed-user-004.jpg',
          avatarFileId: 'file-user-4',
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
      meta: { totalItems: 1, page: 1, limit: 20, totalPages: 1, hasPrev: false, hasNext: false },
    })

    const adminUsersPage = mount(AdminUsersPage)
    await flushPromises()

    expect(adminUsersPage.get('img[alt="Chef Maly avatar"]').attributes('src')).toBe(
      '/api/v1/file/users/seed-user-004.jpg',
    )
    adminUsersPage.unmount()
  })

  it('ButtonImage fills the button with its slotted image and respects the input shape', () => {
    const circleBtn = mount(ButtonImage, {
      props: { size: 'sm', label: 'Circle avatar' },
      slots: { default: '<img src="/avatar.jpg" alt="Avatar" />' },
    })
    expect(circleBtn.classes()).toContain('w-7')
    expect(circleBtn.classes()).toContain('h-7')
    expect(circleBtn.classes()).toContain('rounded-full')
    expect(circleBtn.classes()).toContain('p-0')
    expect(circleBtn.classes()).toContain('overflow-hidden')
    circleBtn.unmount()

    const roundedBtn = mount(ButtonImage, {
      props: { size: 'md', shape: 'rounded', active: true, label: 'Rounded avatar' },
      slots: { default: '<img src="/avatar.jpg" alt="Avatar" />' },
    })
    expect(roundedBtn.classes()).toContain('w-10')
    expect(roundedBtn.classes()).toContain('h-10')
    expect(roundedBtn.classes()).toContain('rounded-lg')
    expect(roundedBtn.classes()).toContain('ring-2')
    roundedBtn.unmount()

    const squareBtn = mount(ButtonImage, {
      props: { size: 'lg', shape: 'square', label: 'Square avatar' },
      slots: { default: '<img src="/avatar.jpg" alt="Avatar" />' },
    })
    expect(squareBtn.classes()).toContain('w-12')
    expect(squareBtn.classes()).toContain('h-12')
    expect(squareBtn.classes()).toContain('rounded-none')
    squareBtn.unmount()
  })
})
