import type { RouteRecordRaw } from 'vue-router'

export const PublicRoutes: RouteRecordRaw[] = [
  { path: '', redirect: '/explore' },
  {
    path: 'explore',
    name: 'explore',
    component: () => import('@/pages/public/ExplorePage.vue'),
    meta: { breadcrumb: 'Explore' },
  },
  {
    path: 'recipes/:id',
    name: 'recipe-detail',
    component: () => import('@/pages/public/RecipeDetailPage.vue'),
    meta: { breadcrumb: 'Recipe Detail' },
  },
  {
    path: 'chefs/:id',
    name: 'chef-profile',
    component: () => import('@/pages/public/MemberProfilePage.vue'),
    meta: { breadcrumb: 'Chef Profile' },
  },
]
