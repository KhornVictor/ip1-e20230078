import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { RecipeStatus, UserRole } from '../common/enums/domain.enums';
import type { AuthenticatedUser } from '../common/interfaces/auth-request.interface';
import type { RecipesRepository } from '../repositories/recipes.repository';
import type { ReviewsRepository } from '../repositories/reviews.repository';
import type { ReviewModel } from '../resources/database/models/review.model';
import { ReviewsService } from './reviews.service';
import { SharedDataService } from './shared-data.service';

describe('ReviewsService (Unary Replies & Multiple Comments)', () => {
  const sharedDataService = new SharedDataService();

  const alice: AuthenticatedUser = {
    id: '11111111-1111-4111-8111-111111111001',
    name: 'Alice',
    email: 'alice@cookshare.test',
    role: UserRole.USER,
  };
  const bob: AuthenticatedUser = {
    id: '11111111-1111-4111-8111-111111111002',
    name: 'Bob',
    email: 'bob@cookshare.test',
    role: UserRole.MEMBER,
  };

  function createService(recipeId = '44444444-4444-4444-8444-444444444001') {
    const rows: ReviewModel[] = [];
    let seq = 1;

    const reviewsRepo = {
      findByRecipeId: jest.fn((targetRecipeId: string) =>
        Promise.resolve(rows.filter((r) => r.recipeId === targetRecipeId)),
      ),
      findById: jest.fn((id: string) =>
        Promise.resolve(rows.find((r) => r.id === id) ?? null),
      ),
      findByIdWithUser: jest.fn((id: string) =>
        Promise.resolve(rows.find((r) => r.id === id) ?? null),
      ),
      create: jest.fn(
        (data: {
          rating: number | null;
          comment: string | null;
          userId: string;
          recipeId: string;
          parentId?: string | null;
        }) => {
          const id = `77777777-7777-4777-8777-${String(seq++).padStart(12, '0')}`;
          const now = new Date(2026, 11, 12, 10, seq, 0);
          const row = {
            id,
            rating: data.rating ?? null,
            comment: data.comment,
            userId: data.userId,
            recipeId: data.recipeId,
            parentId: data.parentId ?? null,
            createdAt: now,
            updatedAt: now,
            user: data.userId === alice.id ? alice : bob,
          } as unknown as ReviewModel;
          rows.push(row);
          return Promise.resolve(row);
        },
      ),
      deleteWhere: jest.fn(({ id }: { id: string }) => {
        const idx = rows.findIndex((r) => r.id === id);
        if (idx >= 0) rows.splice(idx, 1);
        return Promise.resolve(idx >= 0 ? 1 : 0);
      }),
    } as unknown as ReviewsRepository;

    const recipesRepo = {
      findById: jest.fn((id: string) =>
        Promise.resolve(
          id === recipeId
            ? { id: recipeId, status: RecipeStatus.PUBLISHED }
            : null,
        ),
      ),
    } as unknown as RecipesRepository;

    const service = new ReviewsService(
      reviewsRepo,
      recipesRepo,
      sharedDataService,
    );

    return { service, rows, recipeId };
  }

  it('allows the same user to post multiple comments and builds unary reply trees', async () => {
    const { service, recipeId } = createService();

    const first = await service.create(
      recipeId,
      { rating: 4, comment: 'First review' },
      alice,
    );
    const second = await service.create(
      recipeId,
      { rating: null, comment: 'Follow-up note from Alice' },
      alice,
    );
    expect(second.id).not.toBe(first.id);
    expect(second.rating).toBeNull();

    const reply = await service.create(
      recipeId,
      { parentId: first.id, comment: 'Try adding lime juice!', rating: 5 },
      bob,
    );
    expect(reply.parentId).toBe(first.id);
    // Replies must not carry ratings so recipe averages stay accurate
    expect(reply.rating).toBeNull();

    const nestedReply = await service.create(
      recipeId,
      { parentId: reply.id, comment: 'Will try lime next time!' },
      alice,
    );
    expect(nestedReply.parentId).toBe(reply.id);

    const tree = await service.findForRecipe(recipeId, alice);
    expect(tree.averageRating).toBe(4);
    expect(tree.reviewCount).toBe(1);
    expect(tree.commentCount).toBe(4);
    expect(tree.items).toHaveLength(2);

    const firstNode = tree.items.find((item) => item.id === first.id)!;
    expect(firstNode.replies).toHaveLength(1);
    expect(firstNode.replies[0].id).toBe(reply.id);
    expect(firstNode.replies[0].replies).toHaveLength(1);
    expect(firstNode.replies[0].replies[0].id).toBe(nestedReply.id);
  });

  it('rejects empty replies, cross-recipe parents, and unauthorized deletions', async () => {
    const { service, rows, recipeId } = createService();

    const root = await service.create(
      recipeId,
      { rating: 5, comment: 'Awesome dish' },
      alice,
    );

    await expect(
      service.create(recipeId, { parentId: root.id, comment: '   ' }, bob),
    ).rejects.toThrow(BadRequestException);

    // Insert a parent belonging to a different recipe
    rows.push({
      id: '99999999-9999-4999-8999-999999999999',
      rating: 5,
      comment: 'Other recipe review',
      userId: bob.id,
      recipeId: '44444444-4444-4444-8444-444444444999',
      parentId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as unknown as ReviewModel);

    await expect(
      service.create(
        recipeId,
        {
          parentId: '99999999-9999-4999-8999-999999999999',
          comment: 'Cross-recipe reply',
        },
        bob,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.removeForRecipe(recipeId, root.id, bob),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.removeForRecipe(recipeId, root.id, alice),
    ).resolves.toEqual({ deleted: true, id: root.id });
  });
});
