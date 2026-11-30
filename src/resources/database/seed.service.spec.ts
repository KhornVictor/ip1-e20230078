import * as fs from 'fs';
import * as path from 'path';
import { Sequelize } from 'sequelize-typescript';
import { SeedService } from './seed.service';

interface MockBulkModel<T extends object = Record<string, unknown>> {
  findAll: jest.Mock<Promise<T[]>, [unknown?]>;
  bulkCreate: jest.Mock<Promise<unknown[]>, [unknown[], unknown?]>;
}

describe('SeedService (Conflict-Aware Modular JSON Data)', () => {
  const makeMockModel = <T extends object>(
    existingRows: T[] = [],
  ): MockBulkModel<T> => ({
    findAll: jest
      .fn<Promise<T[]>, [unknown?]>()
      .mockResolvedValue(existingRows),
    bulkCreate: jest
      .fn<Promise<unknown[]>, [unknown[], unknown?]>()
      .mockResolvedValue([]),
  });

  function makeSequelize(mockTransaction = {}) {
    return {
      transaction: jest.fn(
        async (cb: (tx: unknown) => Promise<void>): Promise<void> => {
          await cb(mockTransaction);
        },
      ),
    } as unknown as Sequelize;
  }

  it('inserts all 11 modular datasets on an empty database with ignoreDuplicates enabled', async () => {
    const mockTransaction = {};
    const sequelize = makeSequelize(mockTransaction);

    const userModel = makeMockModel();
    const categoryModel = makeMockModel();
    const tagModel = makeMockModel();
    const recipeModel = makeMockModel();
    const ingredientModel = makeMockModel();
    const stepModel = makeMockModel();
    const recipeTagModel = makeMockModel();
    const reviewModel = makeMockModel();
    const favoriteModel = makeMockModel();
    const followModel = makeMockModel();
    const reportModel = makeMockModel();

    const service = new SeedService(
      sequelize,
      userModel as never,
      categoryModel as never,
      tagModel as never,
      recipeModel as never,
      ingredientModel as never,
      stepModel as never,
      recipeTagModel as never,
      reviewModel as never,
      favoriteModel as never,
      followModel as never,
      reportModel as never,
    );

    const result = await service.seed();

    expect(result.seeded).toBe(true);
    expect(userModel.bulkCreate).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          email: 'victor.khorn@student.itc.edu.kh',
          role: 'MEMBER',
          passwordHash: expect.any(String) as string,
        }),
      ]),
      { transaction: mockTransaction, ignoreDuplicates: true },
    );

    const insertedUsers = userModel.bulkCreate.mock.calls[0][0] as Array<
      Record<string, unknown>
    >;
    expect(insertedUsers).toHaveLength(4);
    expect('password' in insertedUsers[0]).toBe(false);
    expect(recipeModel.bulkCreate.mock.calls[0][0]).toHaveLength(227);
    expect(ingredientModel.bulkCreate.mock.calls[0][0]).toHaveLength(897);
    expect(stepModel.bulkCreate.mock.calls[0][0]).toHaveLength(671);
    expect(recipeTagModel.bulkCreate.mock.calls[0][0]).toHaveLength(564);
    expect(reviewModel.bulkCreate.mock.calls[0][0]).toHaveLength(285);
    expect(favoriteModel.bulkCreate.mock.calls[0][0]).toHaveLength(103);
    expect(reportModel.bulkCreate.mock.calls[0][0]).toHaveLength(12);
  });

  it('skips conflicting rows (including natural email/name collisions) and seeds only missing data', async () => {
    const mockTransaction = {};
    const sequelize = makeSequelize(mockTransaction);

    // Simulate existing DB where 1 user exists under a DIFFERENT UUID (matched by email),
    // another exists by ID, and 2 categories + 2 recipes already exist.
    const existingUsers = [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        email: 'victor.khorn@student.itc.edu.kh',
      },
      {
        id: '11111111-1111-4111-8111-111111111002',
        email: 'sophea.pich@example.com',
      },
    ];
    const existingCategories = [
      {
        id: '22222222-2222-4222-8222-222222222001',
        name: 'Khmer Traditional',
      },
    ];
    const existingRecipes = [
      { id: '44444444-4444-4444-8444-444444444001' },
      { id: '44444444-4444-4444-8444-444444444002' },
    ];

    const userModel = makeMockModel(existingUsers);
    const categoryModel = makeMockModel(existingCategories);
    const tagModel = makeMockModel();
    const recipeModel = makeMockModel(existingRecipes);
    const ingredientModel = makeMockModel([
      { id: '55555555-5555-4555-8555-555555555001' },
    ]);
    const stepModel = makeMockModel();
    const recipeTagModel = makeMockModel();
    const reviewModel = makeMockModel([
      {
        id: 'different-review-id',
        userId: '11111111-1111-4111-8111-111111111002',
        recipeId: '44444444-4444-4444-8444-444444444001',
      },
    ]);
    const favoriteModel = makeMockModel();
    const followModel = makeMockModel([
      {
        followerId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        followingId: '11111111-1111-4111-8111-111111111002',
      },
    ]);
    const reportModel = makeMockModel();

    const service = new SeedService(
      sequelize,
      userModel as never,
      categoryModel as never,
      tagModel as never,
      recipeModel as never,
      ingredientModel as never,
      stepModel as never,
      recipeTagModel as never,
      reviewModel as never,
      favoriteModel as never,
      followModel as never,
      reportModel as never,
    );

    const result = await service.seed();

    expect(result.seeded).toBe(true);
    // 2 existing users skipped, 2 missing users inserted
    expect(result.skipped.users).toBe(2);
    expect(result.inserted.users).toBe(2);
    // 1 existing category skipped, 4 inserted
    expect(result.skipped.categories).toBe(1);
    expect(result.inserted.categories).toBe(4);
    // 2 existing recipes skipped, 225 inserted; Victor's recipes remapped to existing DB UUID
    expect(result.skipped.recipes).toBe(2);
    expect(result.inserted.recipes).toBe(225);
    const insertedRecipes = recipeModel.bulkCreate.mock.calls[0][0] as Array<{
      authorId: string;
    }>;
    expect(
      insertedRecipes.some(
        (r) => r.authorId === 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      ),
    ).toBe(true);
    // Existing unique review & remapped follow were both skipped
    expect(result.skipped.reviews).toBe(1);
    expect(result.inserted.reviews).toBe(284);
    expect(followModel.bulkCreate).not.toHaveBeenCalled();
  });

  it('returns seeded: false without calling bulkCreate when all seed records already exist', async () => {
    const sequelize = makeSequelize({});
    const load = <T extends object>(name: string): T[] =>
      JSON.parse(
        fs.readFileSync(path.join(__dirname, 'data', name), 'utf8'),
      ) as T[];

    const userModel = makeMockModel(load('user.json'));
    const categoryModel = makeMockModel(load('category.json'));
    const tagModel = makeMockModel(load('tag.json'));
    const recipeModel = makeMockModel(load('recipe.json'));
    const ingredientModel = makeMockModel(load('ingredient.json'));
    const stepModel = makeMockModel(load('recipe-step.json'));
    const recipeTagModel = makeMockModel(load('recipe-tag.json'));
    const reviewModel = makeMockModel(load('review.json'));
    const favoriteModel = makeMockModel(load('favorite.json'));
    const followModel = makeMockModel(load('follow.json'));
    const reportModel = makeMockModel(load('recipe-report.json'));

    const service = new SeedService(
      sequelize,
      userModel as never,
      categoryModel as never,
      tagModel as never,
      recipeModel as never,
      ingredientModel as never,
      stepModel as never,
      recipeTagModel as never,
      reviewModel as never,
      favoriteModel as never,
      followModel as never,
      reportModel as never,
    );

    const result = await service.seed();

    expect(result.seeded).toBe(false);
    expect(result.inserted.recipes).toBe(0);
    expect(result.skipped.recipes).toBe(227);
    expect(userModel.bulkCreate).not.toHaveBeenCalled();
    expect(recipeModel.bulkCreate).not.toHaveBeenCalled();
  });
});
