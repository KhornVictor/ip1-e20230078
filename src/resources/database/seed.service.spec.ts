import { Sequelize } from 'sequelize-typescript';
import { SeedService } from './seed.service';

interface MockBulkModel {
  count: jest.Mock<Promise<number>, []>;
  bulkCreate: jest.Mock<Promise<unknown[]>, [unknown[], unknown?]>;
}

describe('SeedService (Modular JSON Data)', () => {
  const makeMockModel = (): MockBulkModel => ({
    count: jest.fn<Promise<number>, []>().mockResolvedValue(0),
    bulkCreate: jest
      .fn<Promise<unknown[]>, [unknown[], unknown?]>()
      .mockResolvedValue([]),
  });

  it('loads all 11 modular JSON files and hashes user passwords inside a transaction', async () => {
    const mockTransaction = {};
    const sequelize = {
      transaction: jest.fn(
        async (cb: (tx: unknown) => Promise<void>): Promise<void> => {
          await cb(mockTransaction);
        },
      ),
    } as unknown as Sequelize;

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
      { transaction: mockTransaction },
    );

    const insertedUsers = userModel.bulkCreate.mock.calls[0][0] as Array<
      Record<string, unknown>
    >;
    expect(insertedUsers).toHaveLength(4);
    expect('password' in insertedUsers[0]).toBe(false);
    expect(recipeModel.bulkCreate.mock.calls[0][0]).toHaveLength(7);
    expect(ingredientModel.bulkCreate.mock.calls[0][0]).toHaveLength(17);
    expect(stepModel.bulkCreate.mock.calls[0][0]).toHaveLength(11);
  });

  it('skips seeding when users already exist', async () => {
    const userModel: MockBulkModel = {
      count: jest.fn<Promise<number>, []>().mockResolvedValue(3),
      bulkCreate: jest.fn<Promise<unknown[]>, [unknown[], unknown?]>(),
    };
    const emptyModel = makeMockModel();
    const sequelize = { transaction: jest.fn() } as unknown as Sequelize;

    const service = new SeedService(
      sequelize,
      userModel as never,
      emptyModel as never,
      emptyModel as never,
      emptyModel as never,
      emptyModel as never,
      emptyModel as never,
      emptyModel as never,
      emptyModel as never,
      emptyModel as never,
      emptyModel as never,
      emptyModel as never,
    );

    const result = await service.seed();
    expect(result.seeded).toBe(false);
    expect(userModel.bulkCreate).not.toHaveBeenCalled();
  });
});
