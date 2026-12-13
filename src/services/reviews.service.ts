import { BadRequestException, Injectable } from '@nestjs/common';
import type { CreateReviewDto } from '../common/dto/review.dto';
import type { AuthenticatedUser } from '../common/interfaces/auth-request.interface';
import { RecipesRepository } from '../repositories/recipes.repository';
import { ReviewsRepository } from '../repositories/reviews.repository';
import type { ReviewModel } from '../resources/database/models/review.model';
import {
  SharedDataService,
  type SanitizedUserSummary,
} from './shared-data.service';

export interface CleanReviewView {
  id: string;
  rating: number | null;
  comment: string | null;
  userId: string;
  recipeId: string;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
  reviewer: SanitizedUserSummary | null;
  replies: CleanReviewView[];
}

@Injectable()
export class ReviewsService {
  constructor(
    private readonly reviewsRepository: ReviewsRepository,
    private readonly recipesRepository: RecipesRepository,
    private readonly sharedDataService: SharedDataService,
  ) {}

  async findForRecipe(
    recipeId: string,
    viewer?: AuthenticatedUser,
  ): Promise<{
    recipeId: string;
    averageRating: number;
    reviewCount: number;
    commentCount: number;
    items: CleanReviewView[];
  }> {
    this.sharedDataService.ensureRecipeVisible(
      await this.recipesRepository.findById(recipeId),
      recipeId,
      viewer,
    );

    const reviews = await this.reviewsRepository.findByRecipeId(recipeId);
    const items = this.buildReviewTree(reviews);

    const ratedReviews = reviews.filter(
      (review) => !review.parentId && typeof review.rating === 'number',
    );
    const reviewCount = ratedReviews.length;
    const commentCount = reviews.length;
    const averageRating =
      reviewCount > 0
        ? Number(
            (
              ratedReviews.reduce((sum, item) => sum + Number(item.rating), 0) /
              reviewCount
            ).toFixed(2),
          )
        : 0;

    return {
      recipeId,
      averageRating,
      reviewCount,
      commentCount,
      items,
    };
  }

  async create(
    recipeId: string,
    dto: CreateReviewDto,
    actor: AuthenticatedUser,
  ): Promise<CleanReviewView> {
    this.sharedDataService.ensureRecipeVisible(
      await this.recipesRepository.findById(recipeId),
      recipeId,
      actor,
    );

    const cleanedComment = this.sharedDataService.cleanOptionalText(
      dto.comment,
    );
    const parentId = dto.parentId ?? null;

    if (parentId) {
      const parent = this.sharedDataService.ensureExists(
        await this.reviewsRepository.findById(parentId),
        'Parent comment',
        parentId,
      );
      if (parent.recipeId !== recipeId) {
        throw new BadRequestException(
          'Parent comment does not belong to this recipe',
        );
      }
      if (!cleanedComment) {
        throw new BadRequestException('Reply comment cannot be empty');
      }
    } else if (
      (dto.rating === null || dto.rating === undefined) &&
      !cleanedComment
    ) {
      throw new BadRequestException('Please provide a rating or comment');
    }

    const effectiveRating = parentId ? null : (dto.rating ?? null);

    const saved = await this.reviewsRepository.create({
      rating: effectiveRating,
      comment: cleanedComment,
      userId: actor.id,
      recipeId,
      parentId,
    });

    const reloaded = await this.reviewsRepository.findByIdWithUser(saved.id);
    return this.toCleanReview(reloaded ?? saved, actor);
  }

  async upsert(
    recipeId: string,
    dto: CreateReviewDto,
    actor: AuthenticatedUser,
  ): Promise<CleanReviewView> {
    return this.create(recipeId, dto, actor);
  }

  async remove(
    id: string,
    actor?: AuthenticatedUser,
  ): Promise<{ deleted: true; id: string }> {
    const existing = this.sharedDataService.ensureExists(
      await this.reviewsRepository.findById(id),
      'Review',
      id,
    );

    if (actor) {
      this.sharedDataService.ensureOwnerOrAdmin(
        existing.userId,
        actor,
        'You can only delete your own comments',
      );
    }

    await this.reviewsRepository.deleteWhere({ id });
    return { deleted: true, id };
  }

  async removeForRecipe(
    recipeId: string,
    reviewId: string,
    actor: AuthenticatedUser,
  ): Promise<{ deleted: true; id: string }> {
    const existing = this.sharedDataService.ensureExists(
      await this.reviewsRepository.findById(reviewId),
      'Review',
      reviewId,
    );

    if (existing.recipeId !== recipeId) {
      throw new BadRequestException('Comment does not belong to this recipe');
    }

    this.sharedDataService.ensureOwnerOrAdmin(
      existing.userId,
      actor,
      'You can only delete your own comments',
    );

    await this.reviewsRepository.deleteWhere({ id: reviewId });
    return { deleted: true, id: reviewId };
  }

  private buildReviewTree(reviews: ReviewModel[]): CleanReviewView[] {
    const orderedAsc = [...reviews].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

    const nodeMap = new Map<string, CleanReviewView>();
    for (const review of orderedAsc) {
      nodeMap.set(review.id, this.toCleanReview(review));
    }

    const roots: CleanReviewView[] = [];
    for (const review of orderedAsc) {
      const node = nodeMap.get(review.id);
      if (!node) continue;
      if (
        node.parentId &&
        node.parentId !== node.id &&
        nodeMap.has(node.parentId)
      ) {
        nodeMap.get(node.parentId)!.replies.push(node);
      } else {
        roots.push(node);
      }
    }

    // Show newest top-level comments first while preserving chronological replies underneath.
    return roots.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  private toCleanReview(
    review: ReviewModel,
    fallbackUser?: AuthenticatedUser,
  ): CleanReviewView {
    return {
      id: review.id,
      rating: review.rating ?? null,
      comment: review.comment,
      userId: review.userId,
      recipeId: review.recipeId,
      parentId: review.parentId ?? null,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      reviewer: review.user
        ? this.sharedDataService.sanitizeUserSummary(review.user)
        : fallbackUser
          ? this.sharedDataService.sanitizeUserSummary(fallbackUser)
          : null,
      replies: [],
    };
  }
}
