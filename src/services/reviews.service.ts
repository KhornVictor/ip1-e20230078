import { Injectable } from '@nestjs/common';
import type { UpsertReviewDto } from '../common/dto/review.dto';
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
  rating: number;
  comment: string | null;
  userId: string;
  recipeId: string;
  createdAt: Date;
  updatedAt: Date;
  reviewer: SanitizedUserSummary | null;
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
    items: CleanReviewView[];
  }> {
    this.sharedDataService.ensureRecipeVisible(
      await this.recipesRepository.findById(recipeId),
      recipeId,
      viewer,
    );

    const reviews = await this.reviewsRepository.findByRecipeId(recipeId);
    const items = reviews.map((review) => this.toCleanReview(review));
    const reviewCount = items.length;
    const averageRating =
      reviewCount > 0
        ? Number(
            (
              items.reduce((sum, item) => sum + item.rating, 0) / reviewCount
            ).toFixed(2),
          )
        : 0;

    return {
      recipeId,
      averageRating,
      reviewCount,
      items,
    };
  }

  async upsert(
    recipeId: string,
    dto: UpsertReviewDto,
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

    const existing = await this.reviewsRepository.findByUserAndRecipe(
      actor.id,
      recipeId,
    );

    const saved = existing
      ? await this.reviewsRepository.updateInstance(existing, {
          rating: dto.rating,
          comment: cleanedComment,
        })
      : await this.reviewsRepository.create({
          rating: dto.rating,
          comment: cleanedComment,
          userId: actor.id,
          recipeId,
        });

    const reloaded = await this.reviewsRepository.findByUserAndRecipe(
      saved.userId,
      saved.recipeId,
    );

    return this.toCleanReview(reloaded ?? saved, actor);
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    this.sharedDataService.ensureExists(
      await this.reviewsRepository.findById(id),
      'Review',
      id,
    );

    await this.reviewsRepository.deleteWhere({ id });
    return { deleted: true, id };
  }

  private toCleanReview(
    review: ReviewModel,
    fallbackUser?: AuthenticatedUser,
  ): CleanReviewView {
    return {
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      userId: review.userId,
      recipeId: review.recipeId,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      reviewer: review.user
        ? this.sharedDataService.sanitizeUserSummary(review.user)
        : fallbackUser
          ? this.sharedDataService.sanitizeUserSummary(fallbackUser)
          : null,
    };
  }
}
