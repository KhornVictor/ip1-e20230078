import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import type { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import {
  Difficulty,
  RecipeStatus,
  ReportStatus,
  UserRole,
} from '../../common/enums/domain.enums';
import { CategoryModel } from './models/category.model';
import { FavoriteModel } from './models/favorite.model';
import { FollowModel } from './models/follow.model';
import { IngredientModel } from './models/ingredient.model';
import { RecipeReportModel } from './models/recipe-report.model';
import { RecipeStepModel } from './models/recipe-step.model';
import { RecipeTagModel } from './models/recipe-tag.model';
import { RecipeModel } from './models/recipe.model';
import { ReviewModel } from './models/review.model';
import { TagModel } from './models/tag.model';
import { UserModel } from './models/user.model';

type SeedUserRecord = {
  id: string;
  email: string;
  name: string;
  password: string;
  role: UserRole;
};

type SeedCategoryRecord = {
  id: string;
  name: string;
  description: string | null;
};

type SeedTagRecord = {
  id: string;
  name: string;
};

type SeedRecipeRecord = {
  id: string;
  title: string;
  description: string | null;
  cookingTimeMinutes: number;
  difficulty: Difficulty;
  imageUrl: string | null;
  status: RecipeStatus;
  categoryId: string;
  authorId: string;
};

type SeedIngredientRecord = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  recipeId: string;
};

type SeedRecipeStepRecord = {
  id: string;
  stepNumber: number;
  instruction: string;
  recipeId: string;
};

type SeedRecipeTagRecord = {
  recipeId: string;
  tagId: string;
};

type SeedReviewRecord = {
  id: string;
  rating: number;
  comment: string | null;
  userId: string;
  recipeId: string;
};

type SeedFavoriteRecord = {
  userId: string;
  recipeId: string;
};

type SeedFollowRecord = {
  followerId: string;
  followingId: string;
};

type SeedReportRecord = {
  id: string;
  reason: string;
  status: ReportStatus;
  recipeId: string;
  reporterId: string;
};

export interface SeedSummaryCounts {
  users: number;
  categories: number;
  tags: number;
  recipes: number;
  ingredients: number;
  steps: number;
  recipeTags: number;
  reviews: number;
  favorites: number;
  follows: number;
  reports: number;
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function compositePairKey(left: string, right: string): string {
  return `${left}::${right}`;
}

function sumCounts(counts: SeedSummaryCounts): number {
  let total = 0;
  for (const key of Object.keys(counts) as Array<keyof SeedSummaryCounts>) {
    total += counts[key];
  }
  return total;
}

/**
 * Conflict-aware modular JSON seeder.
 * Skips conflicting records (matching PK or unique keys) and inserts only missing rows.
 */
@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(UserModel) private readonly userModel: typeof UserModel,
    @InjectModel(CategoryModel)
    private readonly categoryModel: typeof CategoryModel,
    @InjectModel(TagModel) private readonly tagModel: typeof TagModel,
    @InjectModel(RecipeModel) private readonly recipeModel: typeof RecipeModel,
    @InjectModel(IngredientModel)
    private readonly ingredientModel: typeof IngredientModel,
    @InjectModel(RecipeStepModel)
    private readonly stepModel: typeof RecipeStepModel,
    @InjectModel(RecipeTagModel)
    private readonly recipeTagModel: typeof RecipeTagModel,
    @InjectModel(ReviewModel) private readonly reviewModel: typeof ReviewModel,
    @InjectModel(FavoriteModel)
    private readonly favoriteModel: typeof FavoriteModel,
    @InjectModel(FollowModel) private readonly followModel: typeof FollowModel,
    @InjectModel(RecipeReportModel)
    private readonly reportModel: typeof RecipeReportModel,
  ) {}

  async onModuleInit(): Promise<void> {
    if (process.env.AUTO_SEED === 'true') {
      await this.seed();
    }
  }

  async seed(): Promise<{
    seeded: boolean;
    message: string;
    inserted: SeedSummaryCounts;
    skipped: SeedSummaryCounts;
  }> {
    const users = this.loadSeedData<SeedUserRecord>('user.json');
    const categories = this.loadSeedData<SeedCategoryRecord>('category.json');
    const tags = this.loadSeedData<SeedTagRecord>('tag.json');
    const recipes = this.loadSeedData<SeedRecipeRecord>('recipe.json');
    const ingredients =
      this.loadSeedData<SeedIngredientRecord>('ingredient.json');
    const steps = this.loadSeedData<SeedRecipeStepRecord>('recipe-step.json');
    const recipeTags =
      this.loadSeedData<SeedRecipeTagRecord>('recipe-tag.json');
    const reviews = this.loadSeedData<SeedReviewRecord>('review.json');
    const favorites = this.loadSeedData<SeedFavoriteRecord>('favorite.json');
    const follows = this.loadSeedData<SeedFollowRecord>('follow.json');
    const reports = this.loadSeedData<SeedReportRecord>('recipe-report.json');

    const inserted: SeedSummaryCounts = {
      users: 0,
      categories: 0,
      tags: 0,
      recipes: 0,
      ingredients: 0,
      steps: 0,
      recipeTags: 0,
      reviews: 0,
      favorites: 0,
      follows: 0,
      reports: 0,
    };

    const skipped: SeedSummaryCounts = { ...inserted };

    await this.sequelize.transaction(async (transaction: Transaction) => {
      const userIdMap = await this.seedUsers(
        users,
        transaction,
        inserted,
        skipped,
      );
      const categoryIdMap = await this.seedNamedEntities(
        this.categoryModel,
        categories,
        transaction,
        inserted,
        skipped,
        'categories',
      );
      const tagIdMap = await this.seedNamedEntities(
        this.tagModel,
        tags,
        transaction,
        inserted,
        skipped,
        'tags',
      );

      const validRecipeIds = await this.seedRecipes(
        recipes,
        userIdMap,
        categoryIdMap,
        transaction,
        inserted,
        skipped,
      );

      await this.seedByIdForRecipe(
        this.ingredientModel,
        ingredients,
        validRecipeIds,
        transaction,
        inserted,
        skipped,
        'ingredients',
      );
      await this.seedByIdForRecipe(
        this.stepModel,
        steps,
        validRecipeIds,
        transaction,
        inserted,
        skipped,
        'steps',
      );
      await this.seedRecipeTags(
        recipeTags,
        validRecipeIds,
        tagIdMap,
        transaction,
        inserted,
        skipped,
      );
      await this.seedReviews(
        reviews,
        userIdMap,
        validRecipeIds,
        transaction,
        inserted,
        skipped,
      );
      await this.seedUserRecipeLinks(
        this.favoriteModel,
        favorites,
        userIdMap,
        validRecipeIds,
        transaction,
        inserted,
        skipped,
        'favorites',
      );
      await this.seedFollows(
        follows,
        userIdMap,
        transaction,
        inserted,
        skipped,
      );
      await this.seedReports(
        reports,
        userIdMap,
        validRecipeIds,
        transaction,
        inserted,
        skipped,
      );
    });

    const totalInserted = sumCounts(inserted);
    const totalSkipped = sumCounts(skipped);

    const message =
      totalInserted > 0
        ? `Seeded ${totalInserted} new records (${inserted.recipes} recipes, ${inserted.ingredients} ingredients, ${inserted.steps} steps); skipped ${totalSkipped} conflicting records`
        : `All ${totalSkipped} seed records already exist; nothing to insert`;

    this.logger.log(message);
    return {
      seeded: totalInserted > 0,
      message,
      inserted,
      skipped,
    };
  }

  private async seedUsers(
    users: SeedUserRecord[],
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
  ): Promise<Map<string, string>> {
    const existingRows = await this.userModel.findAll({
      attributes: ['id', 'email'],
      transaction,
    });

    const existingIds = new Set(existingRows.map((row) => row.id));
    const existingIdByEmail = new Map(
      existingRows.map((row) => [normalizeKey(row.email), row.id]),
    );
    const seenBatchEmails = new Set<string>();
    const userIdMap = new Map<string, string>();
    const pendingUsers: SeedUserRecord[] = [];

    for (const user of users) {
      const normalizedEmail = normalizeKey(user.email);
      const matchedByEmail = existingIdByEmail.get(normalizedEmail);

      if (existingIds.has(user.id)) {
        userIdMap.set(user.id, user.id);
        skipped.users += 1;
        continue;
      }

      if (matchedByEmail) {
        userIdMap.set(user.id, matchedByEmail);
        skipped.users += 1;
        continue;
      }

      if (seenBatchEmails.has(normalizedEmail)) {
        skipped.users += 1;
        continue;
      }

      seenBatchEmails.add(normalizedEmail);
      userIdMap.set(user.id, user.id);
      pendingUsers.push(user);
    }

    if (pendingUsers.length > 0) {
      const hashedUsers = await this.prepareUserRows(pendingUsers);
      await this.userModel.bulkCreate(hashedUsers, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted.users = hashedUsers.length;
    }

    return userIdMap;
  }

  private async seedNamedEntities<
    T extends { id: string; name: string },
    M extends CategoryModel | TagModel,
  >(
    model: {
      findAll: (opts: {
        attributes: string[];
        transaction: Transaction;
      }) => Promise<M[]>;
      bulkCreate: (
        records: T[],
        opts: { transaction: Transaction; ignoreDuplicates: boolean },
      ) => Promise<M[]>;
    },
    items: T[],
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
    bucket: 'categories' | 'tags',
  ): Promise<Map<string, string>> {
    const existingRows = await model.findAll({
      attributes: ['id', 'name'],
      transaction,
    });

    const existingIds = new Set(existingRows.map((row) => row.id));
    const existingIdByName = new Map(
      existingRows.map((row) => [normalizeKey(row.name), row.id]),
    );
    const seenNames = new Set<string>();
    const idMap = new Map<string, string>();
    const toInsert: T[] = [];

    for (const item of items) {
      const normalizedName = normalizeKey(item.name);
      const matchedByName = existingIdByName.get(normalizedName);

      if (existingIds.has(item.id)) {
        idMap.set(item.id, item.id);
        skipped[bucket] += 1;
        continue;
      }

      if (matchedByName) {
        idMap.set(item.id, matchedByName);
        skipped[bucket] += 1;
        continue;
      }

      if (seenNames.has(normalizedName)) {
        skipped[bucket] += 1;
        continue;
      }

      seenNames.add(normalizedName);
      idMap.set(item.id, item.id);
      toInsert.push(item);
    }

    if (toInsert.length > 0) {
      await model.bulkCreate(toInsert, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted[bucket] = toInsert.length;
    }

    return idMap;
  }

  private async seedRecipes(
    recipes: SeedRecipeRecord[],
    userIdMap: Map<string, string>,
    categoryIdMap: Map<string, string>,
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
  ): Promise<Set<string>> {
    const existingRows = await this.recipeModel.findAll({
      attributes: ['id'],
      transaction,
    });
    const validRecipeIds = new Set(existingRows.map((row) => row.id));
    const toInsert: SeedRecipeRecord[] = [];

    for (const recipe of recipes) {
      const resolvedAuthorId = userIdMap.get(recipe.authorId);
      const resolvedCategoryId = categoryIdMap.get(recipe.categoryId);

      if (
        validRecipeIds.has(recipe.id) ||
        !resolvedAuthorId ||
        !resolvedCategoryId
      ) {
        skipped.recipes += 1;
        continue;
      }

      validRecipeIds.add(recipe.id);
      toInsert.push({
        ...recipe,
        authorId: resolvedAuthorId,
        categoryId: resolvedCategoryId,
      });
    }

    if (toInsert.length > 0) {
      await this.recipeModel.bulkCreate(toInsert, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted.recipes = toInsert.length;
    }

    return validRecipeIds;
  }

  private async seedByIdForRecipe<
    T extends { id: string; recipeId: string },
    M extends IngredientModel | RecipeStepModel,
  >(
    model: {
      findAll: (opts: {
        attributes: string[];
        transaction: Transaction;
      }) => Promise<M[]>;
      bulkCreate: (
        records: T[],
        opts: { transaction: Transaction; ignoreDuplicates: boolean },
      ) => Promise<M[]>;
    },
    items: T[],
    validRecipeIds: Set<string>,
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
    bucket: 'ingredients' | 'steps',
  ): Promise<void> {
    const existingRows = await model.findAll({
      attributes: ['id'],
      transaction,
    });
    const seenIds = new Set(existingRows.map((row) => row.id));
    const toInsert: T[] = [];

    for (const item of items) {
      if (seenIds.has(item.id) || !validRecipeIds.has(item.recipeId)) {
        skipped[bucket] += 1;
        continue;
      }
      seenIds.add(item.id);
      toInsert.push(item);
    }

    if (toInsert.length > 0) {
      await model.bulkCreate(toInsert, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted[bucket] = toInsert.length;
    }
  }

  private async seedRecipeTags(
    recipeTags: SeedRecipeTagRecord[],
    validRecipeIds: Set<string>,
    tagIdMap: Map<string, string>,
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
  ): Promise<void> {
    const existingRows = await this.recipeTagModel.findAll({
      attributes: ['recipeId', 'tagId'],
      transaction,
    });
    const seenPairs = new Set(
      existingRows.map((row) => compositePairKey(row.recipeId, row.tagId)),
    );
    const toInsert: SeedRecipeTagRecord[] = [];

    for (const link of recipeTags) {
      const resolvedTagId = tagIdMap.get(link.tagId);
      if (!resolvedTagId || !validRecipeIds.has(link.recipeId)) {
        skipped.recipeTags += 1;
        continue;
      }

      const key = compositePairKey(link.recipeId, resolvedTagId);
      if (seenPairs.has(key)) {
        skipped.recipeTags += 1;
        continue;
      }

      seenPairs.add(key);
      toInsert.push({ recipeId: link.recipeId, tagId: resolvedTagId });
    }

    if (toInsert.length > 0) {
      await this.recipeTagModel.bulkCreate(toInsert, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted.recipeTags = toInsert.length;
    }
  }

  private async seedReviews(
    reviews: SeedReviewRecord[],
    userIdMap: Map<string, string>,
    validRecipeIds: Set<string>,
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
  ): Promise<void> {
    const existingRows = await this.reviewModel.findAll({
      attributes: ['id', 'userId', 'recipeId'],
      transaction,
    });
    const seenIds = new Set(existingRows.map((row) => row.id));
    const seenUserRecipe = new Set(
      existingRows.map((row) => compositePairKey(row.userId, row.recipeId)),
    );
    const toInsert: SeedReviewRecord[] = [];

    for (const review of reviews) {
      const resolvedUserId = userIdMap.get(review.userId);
      if (!resolvedUserId || !validRecipeIds.has(review.recipeId)) {
        skipped.reviews += 1;
        continue;
      }

      const pairKey = compositePairKey(resolvedUserId, review.recipeId);
      if (seenIds.has(review.id) || seenUserRecipe.has(pairKey)) {
        skipped.reviews += 1;
        continue;
      }

      seenIds.add(review.id);
      seenUserRecipe.add(pairKey);
      toInsert.push({ ...review, userId: resolvedUserId });
    }

    if (toInsert.length > 0) {
      await this.reviewModel.bulkCreate(toInsert, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted.reviews = toInsert.length;
    }
  }

  private async seedUserRecipeLinks(
    model: typeof FavoriteModel,
    links: SeedFavoriteRecord[],
    userIdMap: Map<string, string>,
    validRecipeIds: Set<string>,
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
    bucket: 'favorites',
  ): Promise<void> {
    const existingRows = await model.findAll({
      attributes: ['userId', 'recipeId'],
      transaction,
    });
    const seenPairs = new Set(
      existingRows.map((row) => compositePairKey(row.userId, row.recipeId)),
    );
    const toInsert: SeedFavoriteRecord[] = [];

    for (const link of links) {
      const resolvedUserId = userIdMap.get(link.userId);
      if (!resolvedUserId || !validRecipeIds.has(link.recipeId)) {
        skipped[bucket] += 1;
        continue;
      }

      const key = compositePairKey(resolvedUserId, link.recipeId);
      if (seenPairs.has(key)) {
        skipped[bucket] += 1;
        continue;
      }

      seenPairs.add(key);
      toInsert.push({ userId: resolvedUserId, recipeId: link.recipeId });
    }

    if (toInsert.length > 0) {
      await model.bulkCreate(toInsert, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted[bucket] = toInsert.length;
    }
  }

  private async seedFollows(
    follows: SeedFollowRecord[],
    userIdMap: Map<string, string>,
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
  ): Promise<void> {
    const existingRows = await this.followModel.findAll({
      attributes: ['followerId', 'followingId'],
      transaction,
    });
    const seenPairs = new Set(
      existingRows.map((row) =>
        compositePairKey(row.followerId, row.followingId),
      ),
    );
    const toInsert: SeedFollowRecord[] = [];

    for (const follow of follows) {
      const followerId = userIdMap.get(follow.followerId);
      const followingId = userIdMap.get(follow.followingId);
      if (!followerId || !followingId || followerId === followingId) {
        skipped.follows += 1;
        continue;
      }

      const key = compositePairKey(followerId, followingId);
      if (seenPairs.has(key)) {
        skipped.follows += 1;
        continue;
      }

      seenPairs.add(key);
      toInsert.push({ followerId, followingId });
    }

    if (toInsert.length > 0) {
      await this.followModel.bulkCreate(toInsert, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted.follows = toInsert.length;
    }
  }

  private async seedReports(
    reports: SeedReportRecord[],
    userIdMap: Map<string, string>,
    validRecipeIds: Set<string>,
    transaction: Transaction,
    inserted: SeedSummaryCounts,
    skipped: SeedSummaryCounts,
  ): Promise<void> {
    const existingRows = await this.reportModel.findAll({
      attributes: ['id'],
      transaction,
    });
    const seenIds = new Set(existingRows.map((row) => row.id));
    const toInsert: SeedReportRecord[] = [];

    for (const report of reports) {
      const reporterId = userIdMap.get(report.reporterId);
      if (
        seenIds.has(report.id) ||
        !reporterId ||
        !validRecipeIds.has(report.recipeId)
      ) {
        skipped.reports += 1;
        continue;
      }

      seenIds.add(report.id);
      toInsert.push({ ...report, reporterId });
    }

    if (toInsert.length > 0) {
      await this.reportModel.bulkCreate(toInsert, {
        transaction,
        ignoreDuplicates: true,
      });
      inserted.reports = toInsert.length;
    }
  }

  private loadSeedData<T>(fileName: string): T[] {
    const localPath = path.join(__dirname, 'data', fileName);
    const sourceFallbackPath = path.resolve(
      process.cwd(),
      'src',
      'resources',
      'database',
      'data',
      fileName,
    );
    const filePath = fs.existsSync(localPath) ? localPath : sourceFallbackPath;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T[];
  }

  private async prepareUserRows(users: SeedUserRecord[]) {
    const hashCache = new Map<string, string>();
    const rows: Array<{
      id: string;
      email: string;
      name: string;
      passwordHash: string;
      role: UserRole;
    }> = [];

    for (const user of users) {
      let passwordHash = hashCache.get(user.password);
      if (!passwordHash) {
        passwordHash = await bcrypt.hash(user.password, 10);
        hashCache.set(user.password, passwordHash);
      }

      rows.push({
        id: user.id,
        email: user.email,
        name: user.name,
        passwordHash,
        role: user.role,
      });
    }

    return rows;
  }
}
