import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, type Order, type Transaction, type WhereOptions } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import type { RecipeSortOption } from '../common/dto/recipe.dto';
import { Difficulty, RecipeStatus } from '../common/enums/domain.enums';
import { CategoryModel } from '../resources/database/models/category.model';
import { FavoriteModel } from '../resources/database/models/favorite.model';
import { FileModel } from '../resources/database/models/file.model';
import { IngredientModel } from '../resources/database/models/ingredient.model';
import { RecipeStepModel } from '../resources/database/models/recipe-step.model';
import { RecipeTagModel } from '../resources/database/models/recipe-tag.model';
import { RecipeModel } from '../resources/database/models/recipe.model';
import { ReviewModel } from '../resources/database/models/review.model';
import { TagModel } from '../resources/database/models/tag.model';
import { UserModel } from '../resources/database/models/user.model';
import { BaseRepository } from './base.repository';

export interface RecipeCatalogFilter {
  q?: string;
  categoryId?: string;
  tagId?: string;
  difficulty?: Difficulty;
  sort: RecipeSortOption;
  status?: RecipeStatus;
  authorId?: string;
  savedByUserId?: string;
  offset: number;
  limit: number;
}

export interface RecipeAggregateStats {
  averageRating: number;
  reviewCount: number;
  favoriteCount: number;
}

export interface CreateRecipeData {
  title: string;
  description: string | null;
  cookingTimeMinutes: number;
  difficulty: Difficulty;
  imageFileId?: string | null;
  categoryId: string;
  authorId: string;
  ingredients: Array<{ name: string; quantity: number; unit: string }>;
  steps: Array<{ stepNumber: number; instruction: string }>;
  tagIds: string[];
}

export interface UpdateRecipeData {
  title?: string;
  description?: string | null;
  cookingTimeMinutes?: number;
  difficulty?: Difficulty;
  imageFileId?: string | null;
  categoryId?: string;
  ingredients?: Array<{ name: string; quantity: number; unit: string }>;
  steps?: Array<{ stepNumber: number; instruction: string }>;
  tagIds?: string[];
}

@Injectable()
export class RecipesRepository extends BaseRepository<RecipeModel> {
  constructor(
    @InjectModel(RecipeModel) recipeModel: typeof RecipeModel,
    @InjectModel(IngredientModel)
    private readonly ingredientModel: typeof IngredientModel,
    @InjectModel(RecipeStepModel)
    private readonly stepModel: typeof RecipeStepModel,
    @InjectModel(RecipeTagModel)
    private readonly recipeTagModel: typeof RecipeTagModel,
    @InjectModel(ReviewModel)
    private readonly reviewModel: typeof ReviewModel,
    @InjectModel(FavoriteModel)
    private readonly favoriteModel: typeof FavoriteModel,
    sequelize: Sequelize,
  ) {
    super(recipeModel, sequelize);
  }

  async findDetailById(id: string): Promise<RecipeModel | null> {
    return this.model.findByPk(id, {
      include: [
        {
          model: UserModel,
          attributes: ['id', 'name', 'role', 'avatarUrl', 'avatarFileId'],
        },
        { model: FileModel, attributes: ['id', 'url', 'mimetype', 'size'] },
        { model: CategoryModel, attributes: ['id', 'name', 'description'] },
        { model: IngredientModel, separate: true },
        {
          model: RecipeStepModel,
          separate: true,
          order: [['stepNumber', 'ASC']],
        },
        { model: TagModel, through: { attributes: [] } },
      ],
    });
  }

  async findCatalog(filter: RecipeCatalogFilter): Promise<{
    rows: RecipeModel[];
    count: number;
    statsByRecipeId: Map<string, RecipeAggregateStats>;
    favoritedRecipeIds: Set<string>;
  }> {
    const restrictedIdSets: string[][] = [];

    if (filter.tagId) {
      const taggedRows = await this.recipeTagModel.findAll({
        where: { tagId: filter.tagId },
        attributes: ['recipeId'],
      });
      restrictedIdSets.push(taggedRows.map((row) => row.recipeId));
    }

    if (filter.savedByUserId) {
      const savedRows = await this.favoriteModel.findAll({
        where: { userId: filter.savedByUserId },
        attributes: ['recipeId'],
      });
      restrictedIdSets.push(savedRows.map((row) => row.recipeId));
    }

    let intersectedIds: string[] | undefined;
    if (restrictedIdSets.length > 0) {
      intersectedIds = restrictedIdSets.reduce((acc, next) => {
        const nextSet = new Set(next);
        return acc.filter((id) => nextSet.has(id));
      });
      if (intersectedIds.length === 0) {
        return {
          rows: [],
          count: 0,
          statsByRecipeId: new Map(),
          favoritedRecipeIds: new Set(),
        };
      }
    }

    const andConditions: WhereOptions[] = [];
    if (filter.status) {
      andConditions.push({ status: filter.status });
    }
    if (filter.categoryId) {
      andConditions.push({ categoryId: filter.categoryId });
    }
    if (filter.difficulty) {
      andConditions.push({ difficulty: filter.difficulty });
    }
    if (filter.authorId) {
      andConditions.push({ authorId: filter.authorId });
    }
    if (intersectedIds !== undefined) {
      andConditions.push({ id: { [Op.in]: intersectedIds } });
    }

    if (filter.q) {
      const pattern = `%${filter.q}%`;
      const ingredientMatches = await this.ingredientModel.findAll({
        where: { name: { [Op.iLike]: pattern } },
        attributes: ['recipeId'],
      });
      const ingRecipeIds = Array.from(
        new Set(ingredientMatches.map((row) => row.recipeId)),
      );

      const orClauses: WhereOptions[] = [
        { title: { [Op.iLike]: pattern } },
        { description: { [Op.iLike]: pattern } },
      ];
      if (ingRecipeIds.length > 0) {
        orClauses.push({ id: { [Op.in]: ingRecipeIds } });
      }
      andConditions.push({ [Op.or]: orClauses });
    }

    const where: WhereOptions =
      andConditions.length > 0 ? { [Op.and]: andConditions } : {};

    let orderedPageIds: string[];
    let totalCount: number;

    if (filter.sort === 'rating' || filter.sort === 'saves') {
      const allMatched = await this.model.findAll({
        where,
        attributes: ['id', 'createdAt'],
        order: [['createdAt', 'DESC']],
      });
      totalCount = allMatched.length;
      if (totalCount === 0) {
        return {
          rows: [],
          count: 0,
          statsByRecipeId: new Map(),
          favoritedRecipeIds: new Set(),
        };
      }

      const allIds = allMatched.map((r) => r.id);
      const allStats = await this.getAggregateStats(allIds);

      allMatched.sort((a, b) => {
        const statsA = allStats.get(a.id);
        const statsB = allStats.get(b.id);
        if (filter.sort === 'rating') {
          const diff =
            (statsB?.averageRating ?? 0) - (statsA?.averageRating ?? 0);
          if (diff !== 0) return diff;
        } else {
          const diff =
            (statsB?.favoriteCount ?? 0) - (statsA?.favoriteCount ?? 0);
          if (diff !== 0) return diff;
        }
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

      orderedPageIds = allMatched
        .slice(filter.offset, filter.offset + filter.limit)
        .map((r) => r.id);
    } else {
      const order: Order =
        filter.sort === 'time'
          ? [
              ['cookingTimeMinutes', 'ASC'],
              ['createdAt', 'DESC'],
            ]
          : [['createdAt', 'DESC']];

      const { rows: idRows, count } = await this.model.findAndCountAll({
        where,
        attributes: ['id'],
        order,
        limit: filter.limit,
        offset: filter.offset,
      });

      totalCount = count;
      orderedPageIds = idRows.map((r) => r.id);
    }

    if (orderedPageIds.length === 0) {
      return {
        rows: [],
        count: totalCount,
        statsByRecipeId: new Map(),
        favoritedRecipeIds: new Set(),
      };
    }

    const hydrated = await this.model.findAll({
      where: { id: { [Op.in]: orderedPageIds } },
      include: [
        {
          model: UserModel,
          attributes: ['id', 'name', 'role', 'avatarUrl', 'avatarFileId'],
        },
        { model: FileModel, attributes: ['id', 'url', 'mimetype', 'size'] },
        { model: CategoryModel, attributes: ['id', 'name', 'description'] },
        { model: IngredientModel, separate: true },
        {
          model: RecipeStepModel,
          separate: true,
          order: [['stepNumber', 'ASC']],
        },
        { model: TagModel, through: { attributes: [] } },
      ],
    });

    const rowById = new Map(hydrated.map((row) => [row.id, row]));
    const orderedRows = orderedPageIds
      .map((id) => rowById.get(id))
      .filter((row): row is RecipeModel => Boolean(row));

    const statsByRecipeId = await this.getAggregateStats(orderedPageIds);
    const favoritedRecipeIds = filter.savedByUserId
      ? new Set(orderedPageIds)
      : new Set<string>();

    return {
      rows: orderedRows,
      count: totalCount,
      statsByRecipeId,
      favoritedRecipeIds,
    };
  }

  async getAggregateStats(
    recipeIds: string[],
  ): Promise<Map<string, RecipeAggregateStats>> {
    const result = new Map<string, RecipeAggregateStats>();
    for (const id of recipeIds) {
      result.set(id, { averageRating: 0, reviewCount: 0, favoriteCount: 0 });
    }
    if (recipeIds.length === 0) {
      return result;
    }

    const [reviews, favorites] = await Promise.all([
      this.reviewModel.findAll({
        where: {
          recipeId: { [Op.in]: recipeIds },
          parentId: null,
          rating: { [Op.ne]: null },
        },
        attributes: ['recipeId', 'rating'],
      }),
      this.favoriteModel.findAll({
        where: { recipeId: { [Op.in]: recipeIds } },
        attributes: ['recipeId'],
      }),
    ]);

    const ratingSums = new Map<string, number>();
    for (const review of reviews) {
      if (typeof review.rating !== 'number') continue;
      const stats = result.get(review.recipeId);
      if (stats) {
        stats.reviewCount += 1;
        ratingSums.set(
          review.recipeId,
          (ratingSums.get(review.recipeId) ?? 0) + review.rating,
        );
      }
    }

    for (const [id, sum] of ratingSums.entries()) {
      const stats = result.get(id);
      if (stats && stats.reviewCount > 0) {
        stats.averageRating = Number((sum / stats.reviewCount).toFixed(2));
      }
    }

    for (const fav of favorites) {
      const stats = result.get(fav.recipeId);
      if (stats) {
        stats.favoriteCount += 1;
      }
    }

    return result;
  }

  async isRecipeFavoritedByUser(
    recipeId: string,
    userId?: string,
  ): Promise<boolean> {
    if (!userId) return false;
    const found = await this.favoriteModel.findOne({
      where: { recipeId, userId },
    });
    return Boolean(found);
  }

  async getUserFavoritedSet(
    recipeIds: string[],
    userId?: string,
  ): Promise<Set<string>> {
    if (!userId || recipeIds.length === 0) {
      return new Set<string>();
    }
    const rows = await this.favoriteModel.findAll({
      where: {
        userId,
        recipeId: { [Op.in]: recipeIds },
      },
      attributes: ['recipeId'],
    });
    return new Set(rows.map((r) => r.recipeId));
  }

  createWithRelations(data: CreateRecipeData): Promise<RecipeModel> {
    return this.withTransaction(async (transaction: Transaction) => {
      const recipe = await this.create(
        {
          title: data.title,
          description: data.description,
          cookingTimeMinutes: data.cookingTimeMinutes,
          difficulty: data.difficulty,
          imageFileId: data.imageFileId ?? null,
          status: RecipeStatus.PUBLISHED,
          categoryId: data.categoryId,
          authorId: data.authorId,
        },
        transaction,
      );

      await this.ingredientModel.bulkCreate(
        data.ingredients.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
          recipeId: recipe.id,
        })),
        { transaction },
      );

      await this.stepModel.bulkCreate(
        data.steps.map((step) => ({
          stepNumber: step.stepNumber,
          instruction: step.instruction,
          recipeId: recipe.id,
        })),
        { transaction },
      );

      if (data.tagIds.length > 0) {
        await this.recipeTagModel.bulkCreate(
          data.tagIds.map((tagId) => ({
            recipeId: recipe.id,
            tagId,
          })),
          { transaction },
        );
      }

      return recipe;
    });
  }

  updateWithRelations(
    recipe: RecipeModel,
    data: UpdateRecipeData,
  ): Promise<RecipeModel> {
    return this.withTransaction(async (transaction: Transaction) => {
      const scalarPatch: Partial<RecipeModel> = {};
      if (data.title !== undefined) scalarPatch.title = data.title;
      if (data.description !== undefined)
        scalarPatch.description = data.description;
      if (data.cookingTimeMinutes !== undefined)
        scalarPatch.cookingTimeMinutes = data.cookingTimeMinutes;
      if (data.difficulty !== undefined)
        scalarPatch.difficulty = data.difficulty;
      if (data.imageFileId !== undefined)
        scalarPatch.imageFileId = data.imageFileId;
      if (data.categoryId !== undefined)
        scalarPatch.categoryId = data.categoryId;

      if (Object.keys(scalarPatch).length > 0) {
        await this.updateInstance(recipe, scalarPatch, transaction);
      }

      if (data.ingredients !== undefined) {
        await this.ingredientModel.destroy({
          where: { recipeId: recipe.id },
          transaction,
        });
        await this.ingredientModel.bulkCreate(
          data.ingredients.map((item) => ({
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            recipeId: recipe.id,
          })),
          { transaction },
        );
      }

      if (data.steps !== undefined) {
        await this.stepModel.destroy({
          where: { recipeId: recipe.id },
          transaction,
        });
        await this.stepModel.bulkCreate(
          data.steps.map((step) => ({
            stepNumber: step.stepNumber,
            instruction: step.instruction,
            recipeId: recipe.id,
          })),
          { transaction },
        );
      }

      if (data.tagIds !== undefined) {
        await this.recipeTagModel.destroy({
          where: { recipeId: recipe.id },
          transaction,
        });
        if (data.tagIds.length > 0) {
          await this.recipeTagModel.bulkCreate(
            data.tagIds.map((tagId) => ({
              recipeId: recipe.id,
              tagId,
            })),
            { transaction },
          );
        }
      }

      return recipe;
    });
  }
}
