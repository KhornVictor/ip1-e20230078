export type UserRole = 'USER' | 'MEMBER' | 'ADMIN'
export type ViewerRole = 'PUBLIC' | UserRole
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD'
export type RecipeStatus = 'PUBLISHED' | 'HIDDEN'
export type ReportStatus = 'PENDING' | 'RESOLVED' | 'DISMISSED'
export type RecipeSortOption = 'latest' | 'rating' | 'saves' | 'time'

export interface PaginationMeta {
  totalItems: number
  page: number
  limit: number
  totalPages: number
  hasPrev: boolean
  hasNext: boolean
}

export interface ApiSuccessEnvelope<T> {
  success: true
  statusCode: number
  data: T
  meta?: PaginationMeta
  timestamp: string
  path: string
}

export interface ApiErrorEnvelope {
  success?: false
  statusCode?: number
  message?: string | string[]
  error?: string
  details?: string[]
  path?: string
}

export interface UserSummary {
  id: string
  name: string
  role: UserRole
  avatarFileId?: string | null
  avatarUrl?: string | null
}

export interface AuthUser {
  id: string
  email: string
  name: string
  role: UserRole
  avatarFileId?: string | null
  avatarUrl?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface UploadedFileResult {
  id: string
  filename: string
  originalName: string
  category: 'users' | 'foods'
  mimetype: string
  size: number
  url: string
  uploadedById?: string | null
  createdAt?: string
}

export interface UserAvatarUploadResult {
  file: UploadedFileResult
  user: AuthUser
}

export interface Category {
  id: string
  name: string
  description: string | null
}

export interface Tag {
  id: string
  name: string
}

export interface IngredientItem {
  id: string
  name: string
  quantity: number
  unit: string
  recipeId?: string
}

export interface RecipeStepItem {
  id: string
  stepNumber: number
  instruction: string
  recipeId?: string
}

export interface CleanRecipeView {
  id: string
  title: string
  description: string | null
  cookingTimeMinutes: number
  difficulty: Difficulty
  imageUrl: string | null
  status: RecipeStatus
  categoryId: string
  authorId: string
  createdAt: string
  updatedAt: string
  author: UserSummary | null
  category: Category | null
  ingredients: IngredientItem[]
  steps: RecipeStepItem[]
  tags: Tag[]
  averageRating: number
  reviewCount: number
  favoriteCount: number
  isFavorited: boolean
}

export interface PaginatedData<T> {
  items: T[]
  meta: PaginationMeta
}

export interface ReviewItem {
  id: string
  rating: number | null
  comment: string | null
  userId: string
  recipeId: string
  parentId?: string | null
  createdAt: string
  updatedAt: string
  reviewer?: UserSummary | null
  user?: UserSummary | null
  replies?: ReviewItem[]
}

export interface RecipeReviewsPayload {
  recipeId: string
  averageRating: number
  reviewCount?: number
  commentCount?: number
  totalReviews?: number
  items?: ReviewItem[]
  reviews?: ReviewItem[]
}

export interface ChefProfile {
  id: string
  name: string
  role: UserRole
  avatarFileId?: string | null
  avatarUrl?: string | null
  recipeCount: number
  followerCount: number
  followingCount: number
  createdAt?: string
}

export interface FollowEntry {
  id?: string
  name?: string
  role?: UserRole
  avatarFileId?: string | null
  avatarUrl?: string | null
  followedAt?: string
  followerId?: string
  followingId?: string
  createdAt?: string
  follower?: UserSummary
  following?: UserSummary
}

export interface AdminUserRecord {
  id: string
  email: string
  name: string
  role: UserRole
  avatarFileId?: string | null
  avatarUrl?: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminModerationReport {
  id: string
  reason: string
  status: ReportStatus
  recipeId: string
  reporterId: string
  createdAt: string
  updatedAt?: string
  recipe?: {
    id: string
    title: string
    status: RecipeStatus
    authorId: string
  } | null
  reporter?: AdminUserRecord | null
}

export interface RecipeQueryParams {
  q?: string
  categoryId?: string
  tagId?: string
  difficulty?: Difficulty
  sort?: RecipeSortOption
  status?: RecipeStatus
  authorId?: string
  savedOnly?: boolean
  page?: number
  limit?: number
}

export interface CreateRecipePayload {
  title: string
  description?: string | null
  cookingTimeMinutes: number
  difficulty: Difficulty
  imageUrl?: string | null
  categoryId: string
  ingredients: Array<{ name: string; quantity: number; unit: string }>
  steps: Array<{ stepNumber?: number; instruction: string }>
  tagIds?: string[]
}

export type UpdateRecipePayload = Partial<CreateRecipePayload>

export interface ApiAuditEntry {
  id: string
  timestamp: string
  method: string
  url: string
  status: number
  durationMs?: number
  ok: boolean
  summary: string
}
