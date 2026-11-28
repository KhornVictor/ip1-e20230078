import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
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

/**
 * Idempotent demo seed loading modular JSON fixtures from ./data/.
 * Runs automatically on startup only when AUTO_SEED=true and database is empty.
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

  async seed(): Promise<{ seeded: boolean; message: string }> {
    const existingUsers = await this.userModel.count();
    if (existingUsers > 0) {
      return {
        seeded: false,
        message: 'Database already contains data; skipping seed',
      };
    }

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

    const hashedUsers = await this.prepareUserRows(users);

    await this.sequelize.transaction(async (transaction) => {
      await this.userModel.bulkCreate(hashedUsers, { transaction });
      await this.categoryModel.bulkCreate(categories, { transaction });
      await this.tagModel.bulkCreate(tags, { transaction });
      await this.recipeModel.bulkCreate(recipes, { transaction });
      await this.ingredientModel.bulkCreate(ingredients, { transaction });
      await this.stepModel.bulkCreate(steps, { transaction });
      await this.recipeTagModel.bulkCreate(recipeTags, { transaction });
      await this.reviewModel.bulkCreate(reviews, { transaction });
      await this.favoriteModel.bulkCreate(favorites, { transaction });
      await this.followModel.bulkCreate(follows, { transaction });
      await this.reportModel.bulkCreate(reports, { transaction });
    });

    this.logger.log('Seeded CookShare demo database from modular JSON data');
    return {
      seeded: true,
      message: 'Seeded CookShare demo database from modular JSON data',
    };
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
