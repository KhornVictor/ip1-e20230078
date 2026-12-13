import { BadRequestException } from '@nestjs/common';
import {
  Difficulty,
  FileCategory,
  RecipeStatus,
  UserRole,
} from '../common/enums/domain.enums';
import type { CategoriesRepository } from '../repositories/categories.repository';
import type { FilesRepository } from '../repositories/files.repository';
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

  it('links imageFileId from files table on recipe creation and rejects non-food file categories', async () => {
    const foodFile = {
      id: '55555555-5555-4555-8555-555555555555',
      category: FileCategory.FOODS,
      url: '/api/v1/file/foods/dish.png',
      uploadedById: '22222222-2222-4222-8222-222222222222',
    };
    const userAvatarFile = {
      id: '66666666-6666-4666-8666-666666666666',
      category: FileCategory.USERS,
      url: '/api/v1/file/users/avatar.png',
      uploadedById: '22222222-2222-4222-8222-222222222222',
    };

    const createdRecipe = {
      id: '77777777-7777-4777-8777-777777777777',
      title: 'Khmer Salad',
      description: null,
      cookingTimeMinutes: 15,
      difficulty: Difficulty.EASY,
      imageFileId: foodFile.id,
      imageFile: foodFile,
      status: RecipeStatus.PUBLISHED,
      categoryId: '11111111-1111-4111-8111-111111111111',
      authorId: '22222222-2222-4222-8222-222222222222',
      createdAt: new Date(),
      updatedAt: new Date(),
      ingredients: [],
      steps: [],
      tags: [],
    };

    const createWithRelations = jest.fn().mockResolvedValue(createdRecipe);
    const service = new RecipesService(
      {
        createWithRelations,
        findDetailById: jest.fn().mockResolvedValue(createdRecipe),
        getAggregateStats: jest.fn().mockResolvedValue(new Map()),
        isRecipeFavoritedByUser: jest.fn().mockResolvedValue(false),
      } as unknown as RecipesRepository,
      {
        findById: jest.fn().mockResolvedValue({
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Salads',
        }),
      } as unknown as CategoriesRepository,
      {
        findByIds: jest.fn().mockResolvedValue([]),
      } as unknown as TagsRepository,
      sharedDataService,
      {
        findById: jest.fn((id: string) => {
          if (id === foodFile.id) return Promise.resolve(foodFile);
          if (id === userAvatarFile.id) return Promise.resolve(userAvatarFile);
          return Promise.resolve(null);
        }),
        findByUrl: jest.fn().mockResolvedValue(null),
      } as unknown as FilesRepository,
    );

    const memberActor = {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'member@cookshare.test',
      name: 'Member',
      role: UserRole.MEMBER,
    };

    const result = await service.create(
      {
        title: 'Khmer Salad',
        cookingTimeMinutes: 15,
        difficulty: Difficulty.EASY,
        imageFileId: foodFile.id,
        categoryId: '11111111-1111-4111-8111-111111111111',
        ingredients: [{ name: 'Lime', quantity: 1, unit: 'pc' }],
        steps: [{ instruction: 'Toss well.' }],
      },
      memberActor,
    );

    expect(createWithRelations).toHaveBeenCalledWith(
      expect.objectContaining({
        imageFileId: foodFile.id,
      }),
    );
    expect(result.imageFileId).toBe(foodFile.id);
    expect(result.imageUrl).toBe(foodFile.url);

    await expect(
      service.create(
        {
          title: 'Wrong Image Type',
          cookingTimeMinutes: 10,
          difficulty: Difficulty.EASY,
          imageFileId: userAvatarFile.id,
          categoryId: '11111111-1111-4111-8111-111111111111',
          ingredients: [{ name: 'Lime', quantity: 1, unit: 'pc' }],
          steps: [{ instruction: 'Toss well.' }],
        },
        memberActor,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
