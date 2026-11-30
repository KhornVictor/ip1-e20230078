export const AUTH_URLS = {
  register: '/auth/register',
  login: '/auth/login',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
  me: '/auth/me',
} as const

export const PUBLIC_URLS = {
  recipes: '/public/recipes',
  recipeById: (id: string) => `/public/recipes/${id}`,
  recipeReviews: (id: string) => `/public/recipes/${id}/reviews`,
  categories: '/public/categories',
  categoryById: (id: string) => `/public/categories/${id}`,
  tags: '/public/tags',
  tagById: (id: string) => `/public/tags/${id}`,
  chefById: (id: string) => `/public/chefs/${id}`,
  chefFollowers: (id: string) => `/public/chefs/${id}/followers`,
  chefFollowing: (id: string) => `/public/chefs/${id}/following`,
} as const

export const USER_URLS = {
  me: '/user/me',
  favorites: '/user/favorites',
  favoriteRecipe: (id: string) => `/user/recipes/${id}/favorite`,
  recipeReviews: (id: string) => `/user/recipes/${id}/reviews`,
  followChef: (id: string) => `/user/chefs/${id}/follow`,
  reportRecipe: (id: string) => `/user/recipes/${id}/report`,
} as const

export const MEMBER_URLS = {
  recipes: '/member/recipes',
  recipeById: (id: string) => `/member/recipes/${id}`,
} as const

export const ADMIN_URLS = {
  users: '/admin/users',
  userRole: (id: string) => `/admin/users/${id}/role`,
  categories: '/admin/categories',
  categoryById: (id: string) => `/admin/categories/${id}`,
  tags: '/admin/tags',
  tagById: (id: string) => `/admin/tags/${id}`,
  recipes: '/admin/recipes',
  recipeById: (id: string) => `/admin/recipes/${id}`,
  recipeStatus: (id: string) => `/admin/recipes/${id}/status`,
  reviewById: (id: string) => `/admin/reviews/${id}`,
  moderation: '/admin/moderation',
  moderationById: (id: string) => `/admin/moderation/${id}`,
} as const
