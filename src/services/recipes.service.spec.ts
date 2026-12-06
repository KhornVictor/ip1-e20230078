import {
  Difficulty,
  RecipeStatus,
  UserRole,
} from '../common/enums/domain.enums';
import type { CategoriesRepository } from '../repositories/categories.repository';
import type { RecipesRepository } from '../repositories/recipes.repository';
import type { TagsRepository } from '../repositories/tags.repository';
import type { RecipeModel } from '../resources/database/models/recipe.model';
import { RecipesService } from './recipes.service';
import { SharedDataService } from './shared-data.service';

describe('RecipesService Public vs Authenticated Access', () => {
  const sharedDataService = new SharedDataService();

  function buildMockRecipes(count: number): RecipeModel[] {
    return Array.from({ length: count }, (_, idx) => {
      const n = idx + 1;
      const now = new Date(2026, 0, 1, 0, 0, n);
      return {
        id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
        title: `Recipe ${n}`,
        description: `Description ${n}`,
        cookingTimeMinutes: 15 + n,
        difficulty: Difficulty.EASY,
        imageUrl: null,
        status: RecipeStatus.PUBLISHED,
        categoryId: '11111111-1111-4111-8111-111111111111',
        authorId: '22222222-2222-4222-8222-222222222222',
        createdAt: now,
        updatedAt: now,
        author: {
          id: '22222222-2222-4222-8222-222222222222',
          name: 'Chef Sokha',
          role: UserRole.MEMBER,
        },
        category: {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Khmer Classics',
          description: null,
        },
        ingredients: [],
        steps: [],
        tags: [],
      } as unknown as RecipeModel;
    });
  }

  function createService(totalRecipes = 25) {
    const allRecipes = buildMockRecipes(totalRecipes);

    const findCatalog = jest.fn(
      ({ offset, limit }: { offset: number; limit: number }) =>
        Promise.resolve({
          rows: allRecipes.slice(offset, offset + limit),
          count: allRecipes.length,
          statsByRecipeId: new Map(),
          favoritedRecipeIds: new Set<string>(),
        }),
    );

    const getUserFavoritedSet = jest.fn().mockResolvedValue(new Set<string>());

    const service = new RecipesService(
      {
        findCatalog,
        getUserFavoritedSet,
      } as unknown as RecipesRepository,
      {} as CategoriesRepository,
      {} as TagsRepository,
      sharedDataService,
    );

    return { service, findCatalog };
  }

  it('caps public user queries at 12 recipes total regardless of requested limit or page', async () => {
    const { service, findCatalog } = createService(25);

    const defaultPublic = await service.findAll({});
    expect(defaultPublic.data).toHaveLength(12);
    expect(defaultPublic.meta).toEqual({
      totalItems: 12,
      page: 1,
      limit: 12,
      totalPages: 1,
      hasPrev: false,
      hasNext: false,
    });
    expect(findCatalog).toHaveBeenLastCalledWith(
      expect.objectContaining({ offset: 0, limit: 12 }),
    );

    const oversizedLimitPublic = await service.findAll({ page: 1, limit: 30 });
    expect(oversizedLimitPublic.data).toHaveLength(12);
    expect(oversizedLimitPublic.meta).toEqual({
      totalItems: 12,
      page: 1,
      limit: 12,
      totalPages: 1,
      hasPrev: false,
      hasNext: false,
    });

    const page1Nine = await service.findAll({ page: 1, limit: 9 });
    expect(page1Nine.data).toHaveLength(9);
    expect(page1Nine.meta).toEqual({
      totalItems: 12,
      page: 1,
      limit: 9,
      totalPages: 2,
      hasPrev: false,
      hasNext: true,
    });

    const page2Nine = await service.findAll({ page: 2, limit: 9 });
    expect(page2Nine.data).toHaveLength(3);
    expect(page2Nine.meta).toEqual({
      totalItems: 12,
      page: 2,
      limit: 9,
      totalPages: 2,
      hasPrev: true,
      hasNext: false,
    });

    const callsBeforePage2 = findCatalog.mock.calls.length;
    const beyondLimit = await service.findAll({ page: 2, limit: 12 });
    expect(beyondLimit.data).toHaveLength(0);
    expect(beyondLimit.meta?.hasNext).toBe(false);
    expect(findCatalog).toHaveBeenCalledTimes(callsBeforePage2);
  });

  it('allows authenticated users to query all recipes without the 12-recipe cap', async () => {
    const { service } = createService(25);
    const viewer = {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'user@cookshare.test',
      name: 'Auth User',
      role: UserRole.USER,
    };

    const page1 = await service.findAll({ page: 1, limit: 12 }, viewer);
    expect(page1.data).toHaveLength(12);
    expect(page1.meta).toEqual({
      totalItems: 25,
      page: 1,
      limit: 12,
      totalPages: 3,
      hasPrev: false,
      hasNext: true,
    });

    const page2 = await service.findAll({ page: 2, limit: 12 }, viewer);
    expect(page2.data).toHaveLength(12);
    expect(page2.data[0].title).toBe('Recipe 13');
    expect(page2.meta?.hasNext).toBe(true);

    const allAtOnce = await service.findAll({ page: 1, limit: 50 }, viewer);
    expect(allAtOnce.data).toHaveLength(25);
    expect(allAtOnce.meta?.totalItems).toBe(25);
    expect(allAtOnce.meta?.hasNext).toBe(false);
  });
});
