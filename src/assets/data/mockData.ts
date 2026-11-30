export type Role = 'USER' | 'MEMBER' | 'ADMIN'
export type ViewerRole = 'PUBLIC' | Role
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD'
export type RecipeStatus = 'PUBLISHED' | 'HIDDEN'
export type ReportStatus = 'PENDING' | 'RESOLVED' | 'DISMISSED'

export interface User {
  id: string
  email: string
  name: string
  role: Role
  createdAt: string
  updatedAt: string
}

export interface Category {
  id: string
  name: string
  description: string | null
}

export interface Recipe {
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
}

export interface Ingredient {
  id: string
  name: string
  quantity: number
  unit: string
  recipeId: string
}

export interface RecipeStep {
  id: string
  stepNumber: number
  instruction: string
  recipeId: string
}

export interface Tag {
  id: string
  name: string
}

export interface RecipeTag {
  recipeId: string
  tagId: string
}

export interface Review {
  id: string
  rating: number
  comment: string | null
  userId: string
  recipeId: string
  createdAt: string
  updatedAt: string
}

export interface Favorite {
  userId: string
  recipeId: string
  createdAt: string
}

export interface Follow {
  followerId: string
  followingId: string
  createdAt: string
}

export interface RecipeReport {
  id: string
  reason: string
  status: ReportStatus
  recipeId: string
  reporterId: string
  createdAt: string
}

export const mockUsers: User[] = [
  {
    id: 'user-1',
    email: 'victor.khorn@student.itc.edu.kh',
    name: 'Victor Khorn',
    role: 'MEMBER',
    createdAt: '2026-10-10T08:00:00Z',
    updatedAt: '2026-10-18T10:00:00Z',
  },
  {
    id: 'user-2',
    email: 'sophea.pich@example.com',
    name: 'Sophea Pich',
    role: 'MEMBER',
    createdAt: '2026-10-12T09:30:00Z',
    updatedAt: '2026-10-20T14:00:00Z',
  },
  {
    id: 'user-3',
    email: 'moderator@cookshare.itc.kh',
    name: 'Dara Chan',
    role: 'ADMIN',
    createdAt: '2026-10-01T07:00:00Z',
    updatedAt: '2026-10-25T12:00:00Z',
  },
]

export const mockCategories: Category[] = [
  { id: 'cat-1', name: 'Khmer Traditional', description: 'Authentic Cambodian heritage dishes' },
  { id: 'cat-2', name: 'Soups & Stews', description: 'Fragrant broths and slow-simmered stews' },
  { id: 'cat-3', name: 'Stir-Fries & Mains', description: 'Quick wok-seared plates and main courses' },
  { id: 'cat-4', name: 'Desserts & Sweets', description: 'Tropical coconut sweets and puddings' },
  { id: 'cat-5', name: 'Salads & Starters', description: 'Fresh herbs, salads, and light appetizers' },
]

export const mockTags: Tag[] = [
  { id: 'tag-1', name: 'Authentic Khmer' },
  { id: 'tag-2', name: 'Under 30 Mins' },
  { id: 'tag-3', name: 'Spicy' },
  { id: 'tag-4', name: 'Comfort Food' },
  { id: 'tag-5', name: 'Herb-Rich' },
]

export const mockRecipes: Recipe[] = [
  {
    id: 'rec-1',
    title: 'Traditional Khmer Samlor Korko',
    description: 'Hearty Cambodian vegetable soup with green kroeung, roasted ground rice, and catfish.',
    cookingTimeMinutes: 50,
    difficulty: 'MEDIUM',
    imageUrl: 'https://images.unsplash.com/photo-1547592180-85f173990554?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    categoryId: 'cat-1',
    authorId: 'user-1',
    createdAt: '2026-10-18T10:30:00Z',
    updatedAt: '2026-10-18T10:30:00Z',
  },
  {
    id: 'rec-2',
    title: 'Cambodian Beef Lok Lak',
    description: 'Wok-seared marinated beef cubes served with crisp watercress and lime-Kampot pepper dip.',
    cookingTimeMinutes: 25,
    difficulty: 'EASY',
    imageUrl: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    categoryId: 'cat-3',
    authorId: 'user-2',
    createdAt: '2026-10-21T14:15:00Z',
    updatedAt: '2026-10-21T14:15:00Z',
  },
  {
    id: 'rec-3',
    title: 'Steamed Fish Amok',
    description: 'Delicate river fish gently steamed in a velvety coconut kroeung custard inside banana leaves.',
    cookingTimeMinutes: 45,
    difficulty: 'HARD',
    imageUrl: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    categoryId: 'cat-1',
    authorId: 'user-1',
    createdAt: '2026-10-23T08:00:00Z',
    updatedAt: '2026-10-23T08:00:00Z',
  },
  {
    id: 'rec-4',
    title: 'Lemongrass Prawn Sour Soup',
    description: 'Zesty aromatic lemongrass broth with tiger prawns, straw mushrooms, and fresh lime.',
    cookingTimeMinutes: 20,
    difficulty: 'EASY',
    imageUrl: 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    categoryId: 'cat-2',
    authorId: 'user-2',
    createdAt: '2026-10-24T16:20:00Z',
    updatedAt: '2026-10-24T16:20:00Z',
  },
  {
    id: 'rec-5',
    title: 'Mango Sticky Rice',
    description: 'Warm coconut-infused glutinous rice paired with sweet ripe mango and toasted sesame.',
    cookingTimeMinutes: 35,
    difficulty: 'EASY',
    imageUrl: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    categoryId: 'cat-4',
    authorId: 'user-1',
    createdAt: '2026-10-25T11:00:00Z',
    updatedAt: '2026-10-25T11:00:00Z',
  },
  {
    id: 'rec-6',
    title: 'Green Papaya & Herb Salad',
    description: 'Crunchy shredded green papaya tossed with crushed peanuts, dried shrimp, and tangy lime dressing.',
    cookingTimeMinutes: 15,
    difficulty: 'EASY',
    imageUrl: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    categoryId: 'cat-5',
    authorId: 'user-2',
    createdAt: '2026-10-26T09:00:00Z',
    updatedAt: '2026-10-26T09:00:00Z',
  },
  {
    id: 'rec-7',
    title: 'Unverified Wild Mushroom Brew',
    description: 'Flagged submission missing safe cooking temperature and foraging warnings.',
    cookingTimeMinutes: 15,
    difficulty: 'HARD',
    imageUrl: null,
    status: 'HIDDEN',
    categoryId: 'cat-2',
    authorId: 'user-2',
    createdAt: '2026-10-26T10:00:00Z',
    updatedAt: '2026-10-26T10:00:00Z',
  },
]

export const mockIngredients: Ingredient[] = [
  { id: 'ing-1', name: 'Green Kroeung paste', quantity: 3, unit: 'tbsp', recipeId: 'rec-1' },
  { id: 'ing-2', name: 'River catfish fillets', quantity: 400, unit: 'g', recipeId: 'rec-1' },
  { id: 'ing-3', name: 'Roasted pounded rice', quantity: 3, unit: 'tbsp', recipeId: 'rec-1' },
  { id: 'ing-4', name: 'Green papaya & pumpkin', quantity: 2, unit: 'cup', recipeId: 'rec-1' },
  { id: 'ing-5', name: 'Beef sirloin (cubed)', quantity: 500, unit: 'g', recipeId: 'rec-2' },
  { id: 'ing-6', name: 'Oyster sauce', quantity: 2, unit: 'tbsp', recipeId: 'rec-2' },
  { id: 'ing-7', name: 'Kampot black pepper', quantity: 1.5, unit: 'tsp', recipeId: 'rec-2' },
  { id: 'ing-8', name: 'Fresh limes', quantity: 3, unit: 'pcs', recipeId: 'rec-2' },
  { id: 'ing-9', name: 'Firm white fish fillets', quantity: 450, unit: 'g', recipeId: 'rec-3' },
  { id: 'ing-10', name: 'Coconut cream', quantity: 300, unit: 'ml', recipeId: 'rec-3' },
  { id: 'ing-11', name: 'Yellow Kroeung paste', quantity: 4, unit: 'tbsp', recipeId: 'rec-3' },
  { id: 'ing-12', name: 'Tiger prawns', quantity: 350, unit: 'g', recipeId: 'rec-4' },
  { id: 'ing-13', name: 'Lemongrass stalks', quantity: 3, unit: 'pcs', recipeId: 'rec-4' },
  { id: 'ing-14', name: 'Glutinous sweet rice', quantity: 300, unit: 'g', recipeId: 'rec-5' },
  { id: 'ing-15', name: 'Ripe honey mangoes', quantity: 2, unit: 'pcs', recipeId: 'rec-5' },
  { id: 'ing-16', name: 'Shredded green papaya', quantity: 250, unit: 'g', recipeId: 'rec-6' },
  { id: 'ing-17', name: 'Wild forest mushrooms', quantity: 500, unit: 'g', recipeId: 'rec-7' },
]

export const mockRecipeSteps: RecipeStep[] = [
  { id: 'step-1', stepNumber: 1, instruction: 'Saute kroeung paste and dissolved prahok in oil for 2 minutes until fragrant.', recipeId: 'rec-1' },
  { id: 'step-2', stepNumber: 2, instruction: 'Toss in catfish and roasted rice powder, then pour in stock and bring to a boil.', recipeId: 'rec-1' },
  { id: 'step-3', stepNumber: 3, instruction: 'Simmer pumpkin and papaya until tender, season with fish sauce and moringa leaves.', recipeId: 'rec-1' },
  { id: 'step-4', stepNumber: 1, instruction: 'Marinate beef cubes with oyster sauce, garlic, and Kampot pepper for 20 minutes.', recipeId: 'rec-2' },
  { id: 'step-5', stepNumber: 2, instruction: 'Sear beef over high heat for 2 minutes and serve over watercress with lime-pepper dip.', recipeId: 'rec-2' },
  { id: 'step-6', stepNumber: 1, instruction: 'Whisk yellow kroeung, coconut cream, egg, and fish sauce into a smooth custard.', recipeId: 'rec-3' },
  { id: 'step-7', stepNumber: 2, instruction: 'Fold in fish, ladle into banana leaf cups, and steam for 20 minutes.', recipeId: 'rec-3' },
  { id: 'step-8', stepNumber: 1, instruction: 'Simmer bruised lemongrass and galangal for 5 minutes, add prawns and lime juice.', recipeId: 'rec-4' },
  { id: 'step-9', stepNumber: 1, instruction: 'Steam soaked sticky rice for 20 minutes, fold in sweet coconut milk, and serve with mango.', recipeId: 'rec-5' },
  { id: 'step-10', stepNumber: 1, instruction: 'Pound garlic and chilies, toss with shredded papaya, lime juice, and roasted peanuts.', recipeId: 'rec-6' },
  { id: 'step-11', stepNumber: 1, instruction: 'Soak unwashed mushrooms briefly in cold water.', recipeId: 'rec-7' },
]

export const mockRecipeTags: RecipeTag[] = [
  { recipeId: 'rec-1', tagId: 'tag-1' },
  { recipeId: 'rec-1', tagId: 'tag-4' },
  { recipeId: 'rec-2', tagId: 'tag-1' },
  { recipeId: 'rec-2', tagId: 'tag-2' },
  { recipeId: 'rec-3', tagId: 'tag-1' },
  { recipeId: 'rec-4', tagId: 'tag-2' },
  { recipeId: 'rec-4', tagId: 'tag-3' },
  { recipeId: 'rec-5', tagId: 'tag-4' },
  { recipeId: 'rec-6', tagId: 'tag-2' },
  { recipeId: 'rec-6', tagId: 'tag-5' },
]

export const mockReviews: Review[] = [
  {
    id: 'rev-1',
    rating: 5,
    comment: 'Roasted pounded rice gives this Samlor Korko an unmistakable authentic aroma!',
    userId: 'user-2',
    recipeId: 'rec-1',
    createdAt: '2026-10-19T14:20:00Z',
    updatedAt: '2026-10-19T14:20:00Z',
  },
  {
    id: 'rev-2',
    rating: 5,
    comment: 'Clear proportions and balanced seasoning.',
    userId: 'user-3',
    recipeId: 'rec-1',
    createdAt: '2026-10-20T09:11:00Z',
    updatedAt: '2026-10-20T09:11:00Z',
  },
  {
    id: 'rev-3',
    rating: 5,
    comment: 'Searing the beef in small batches keeps it super tender.',
    userId: 'user-1',
    recipeId: 'rec-2',
    createdAt: '2026-10-22T19:30:00Z',
    updatedAt: '2026-10-22T19:30:00Z',
  },
  {
    id: 'rev-4',
    rating: 5,
    comment: 'Velvety texture and rich coconut flavor.',
    userId: 'user-2',
    recipeId: 'rec-3',
    createdAt: '2026-10-24T11:00:00Z',
    updatedAt: '2026-10-24T11:00:00Z',
  },
  {
    id: 'rev-5',
    rating: 4,
    comment: 'Quick weeknight soup with great brightness.',
    userId: 'user-1',
    recipeId: 'rec-4',
    createdAt: '2026-10-25T18:10:00Z',
    updatedAt: '2026-10-25T18:10:00Z',
  },
]

export const mockFavorites: Favorite[] = [
  { userId: 'user-1', recipeId: 'rec-2', createdAt: '2026-10-22T20:00:00Z' },
  { userId: 'user-1', recipeId: 'rec-4', createdAt: '2026-10-25T18:15:00Z' },
  { userId: 'user-2', recipeId: 'rec-1', createdAt: '2026-10-19T14:25:00Z' },
]

export const mockFollows: Follow[] = [
  { followerId: 'user-1', followingId: 'user-2', createdAt: '2026-10-20T10:00:00Z' },
]

export const mockRecipeReports: RecipeReport[] = [
  {
    id: 'rep-1',
    reason: 'Unsafe cooking instructions without proper mushroom identification or boiling',
    status: 'PENDING',
    recipeId: 'rec-7',
    reporterId: 'user-1',
    createdAt: '2026-10-26T10:05:00Z',
  },
  {
    id: 'rep-2',
    reason: 'Duplicate ingredient wording checked and cleaned',
    status: 'RESOLVED',
    recipeId: 'rec-2',
    reporterId: 'user-2',
    createdAt: '2026-10-23T11:45:00Z',
  },
]
