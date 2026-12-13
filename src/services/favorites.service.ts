import { Injectable } from '@nestjs/common';
import { RecipeStatus, UserRole } from '../common/enums/domain.enums';
import type { AuthenticatedUser } from '../common/interfaces/auth-request.interface';
import { FavoritesRepository } from '../repositories/favorites.repository';
import { RecipesRepository } from '../repositories/recipes.repository';
import { SharedDataService } from './shared-data.service';

@Injectable()
export class FavoritesService {
  constructor(
    private readonly favoritesRepository: FavoritesRepository,
    private readonly recipesRepository: RecipesRepository,
    private readonly sharedDataService: SharedDataService,
  ) {}

  async listForUser(actor: AuthenticatedUser) {
    const rows = await this.favoritesRepository.findUserFavorites(actor.id);
    return rows
      .filter(
        (fav) =>
          fav.recipe &&
          (fav.recipe.status === RecipeStatus.PUBLISHED ||
            actor.role === UserRole.ADMIN),
      )
      .map((fav) => ({
        userId: fav.userId,
        recipeId: fav.recipeId,
        createdAt: fav.createdAt,
        recipe: fav.recipe
          ? {
              id: fav.recipe.id,
              title: fav.recipe.title,
              description: fav.recipe.description,
              cookingTimeMinutes: fav.recipe.cookingTimeMinutes,
              difficulty: fav.recipe.difficulty,
              imageFileId: fav.recipe.imageFileId ?? null,
              imageUrl: fav.recipe.imageFile?.url ?? null,
              status: fav.recipe.status,
              category: fav.recipe.category
                ? {
                    id: fav.recipe.category.id,
                    name: fav.recipe.category.name,
                  }
                : null,
              author: fav.recipe.author
                ? this.sharedDataService.sanitizeUserSummary(fav.recipe.author)
                : null,
            }
          : null,
      }));
  }

  async toggle(recipeId: string, actor: AuthenticatedUser) {
    this.sharedDataService.ensureRecipeVisible(
      await this.recipesRepository.findById(recipeId),
      recipeId,
      actor,
    );

    const existing = await this.favoritesRepository.findOneByUserAndRecipe(
      actor.id,
      recipeId,
    );

    let favorited: boolean;
    if (existing) {
      await this.favoritesRepository.deleteWhere({
        userId: actor.id,
        recipeId,
      });
      favorited = false;
    } else {
      await this.favoritesRepository.create({ userId: actor.id, recipeId });
      favorited = true;
    }

    const favoriteCount =
      await this.favoritesRepository.countByRecipe(recipeId);
    return { recipeId, favorited, favoriteCount };
  }

  async remove(recipeId: string, actor: AuthenticatedUser) {
    this.sharedDataService.ensureRecipeVisible(
      await this.recipesRepository.findById(recipeId),
      recipeId,
      actor,
    );
    await this.favoritesRepository.deleteWhere({
      userId: actor.id,
      recipeId,
    });
    const favoriteCount =
      await this.favoritesRepository.countByRecipe(recipeId);
    return { recipeId, favorited: false, favoriteCount };
  }
}
