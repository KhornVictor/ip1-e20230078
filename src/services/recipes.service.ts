import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import type {
  CreateRecipeDto,
  QueryRecipesDto,
  UpdateRecipeDto,
  UpdateRecipeStatusDto,
} from '../common/dto/recipe.dto';
import {
  FileCategory,
  RecipeStatus,
  UserRole,
} from '../common/enums/domain.enums';
import { toPaginatedEnvelope } from '../common/helper/response-structure.helper';
import type { ControllerResponseEnvelope } from '../common/interfaces/api-response.interface';
import type { AuthenticatedUser } from '../common/interfaces/auth-request.interface';
import { CategoriesRepository } from '../repositories/categories.repository';
import { FilesRepository } from '../repositories/files.repository';
import {
  RecipesRepository,
  type RecipeAggregateStats,
} from '../repositories/recipes.repository';
import { TagsRepository } from '../repositories/tags.repository';
import type { RecipeModel } from '../resources/database/models/recipe.model';
import {
  SharedDataService,
  type SanitizedUserSummary,
} from './shared-data.service';

const PUBLIC_RECIPE_LIMIT = 12;
const DEFAULT_AUTHENTICATED_LIMIT = 9;

export interface CleanRecipeView {
  id: string;
  title: string;
  description: string | null;
  cookingTimeMinutes: number;
  difficulty: string;
  imageFileId: string | null;
  imageUrl: string | null;
  status: RecipeStatus;
  categoryId: string;
  authorId: string;
  createdAt: Date;
  updatedAt: Date;
  author: SanitizedUserSummary | null;
  category: { id: string; name: string; description: string | null } | null;
  ingredients: Array<{
    id: string;
    name: string;
    quantity: number;
    unit: string;
  }>;
  steps: Array<{ id: string; stepNumber: number; instruction: string }>;
  tags: Array<{ id: string; name: string }>;
  averageRating: number;
  reviewCount: number;
  favoriteCount: number;
  isFavorited: boolean;
}

@Injectable()
export class RecipesService {
  constructor(
    private readonly recipesRepository: RecipesRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly tagsRepository: TagsRepository,
    private readonly sharedDataService: SharedDataService,
    @Optional() private readonly filesRepository?: FilesRepository,
  ) {}

  async findAll(
    query: QueryRecipesDto,
    viewer?: AuthenticatedUser,
    options?: { forceAuthorId?: string },
  ): Promise<ControllerResponseEnvelope<CleanRecipeView[]>> {
    const isPublicViewer = !viewer;
    const requestedLimit =
      query.limit ??
      (isPublicViewer ? PUBLIC_RECIPE_LIMIT : DEFAULT_AUTHENTICATED_LIMIT);
    const { page, limit, offset } = this.sharedDataService.normalizePagination(
      query.page ?? 1,
      requestedLimit,
    );
    const responseLimit = isPublicViewer
      ? Math.min(limit, PUBLIC_RECIPE_LIMIT)
      : limit;

    if (query.savedOnly && !viewer) {
      return toPaginatedEnvelope(
        [],
        this.sharedDataService.buildPaginationMeta(0, page, responseLimit),
      );
    }

    // Public (unauthenticated) users can browse at most the first 12 recipes.
    if (isPublicViewer && offset >= PUBLIC_RECIPE_LIMIT) {
      return toPaginatedEnvelope(
        [],
        this.sharedDataService.buildPaginationMeta(0, page, responseLimit),
      );
    }

    const queryLimit = isPublicViewer
      ? Math.min(limit, PUBLIC_RECIPE_LIMIT - offset)
      : limit;

    const isAdmin = viewer?.role === UserRole.ADMIN;
    const isOwnScope =
      Boolean(options?.forceAuthorId) && viewer?.id === options?.forceAuthorId;
    const effectiveStatus =
      isAdmin || isOwnScope ? query.status : RecipeStatus.PUBLISHED;
    const cleanedSearch = this.sharedDataService.cleanOptionalText(query.q);

    const { rows, count, statsByRecipeId } =
      await this.recipesRepository.findCatalog({
        q: cleanedSearch ?? undefined,
        categoryId: query.categoryId,
        tagId: query.tagId,
        difficulty: query.difficulty,
        sort: query.sort ?? 'latest',
        status: effectiveStatus,
        authorId: options?.forceAuthorId ?? query.authorId,
        savedByUserId: query.savedOnly ? viewer?.id : undefined,
        offset,
        limit: queryLimit,
      });

    const favoritedSet = await this.recipesRepository.getUserFavoritedSet(
      rows.map((r) => r.id),
      viewer?.id,
    );

    const items = rows.map((recipe) =>
      this.toCleanRecipeView(
        recipe,
        statsByRecipeId.get(recipe.id) ?? {
          averageRating: 0,
          reviewCount: 0,
          favoriteCount: 0,
        },
        favoritedSet.has(recipe.id),
      ),
    );

    const visibleCount = isPublicViewer
      ? Math.min(count, PUBLIC_RECIPE_LIMIT)
      : count;
    const meta = this.sharedDataService.buildPaginationMeta(
      visibleCount,
      page,
      responseLimit,
    );
    return toPaginatedEnvelope(items, meta);
  }

  async findOne(
    id: string,
    viewer?: AuthenticatedUser,
  ): Promise<CleanRecipeView> {
    const recipe = this.sharedDataService.ensureRecipeVisible(
      await this.recipesRepository.findDetailById(id),
      id,
      viewer,
    );

    const [statsMap, isFavorited] = await Promise.all([
      this.recipesRepository.getAggregateStats([recipe.id]),
      this.recipesRepository.isRecipeFavoritedByUser(recipe.id, viewer?.id),
    ]);

    return this.toCleanRecipeView(
      recipe,
      statsMap.get(recipe.id) ?? {
        averageRating: 0,
        reviewCount: 0,
        favoriteCount: 0,
      },
      isFavorited,
    );
  }

  async create(
    dto: CreateRecipeDto,
    actor: AuthenticatedUser,
  ): Promise<CleanRecipeView> {
    await this.ensureCategoryExists(dto.categoryId);
    const uniqueTagIds = await this.validateAndDeduplicateTags(
      dto.tagIds ?? [],
    );
    const resolvedImageFileId = await this.resolveRecipeImageFileId(
      dto.imageFileId,
      actor,
    );

    const created = await this.recipesRepository.createWithRelations({
      title: this.sharedDataService.cleanText(dto.title),
      description: this.sharedDataService.cleanOptionalText(dto.description),
      cookingTimeMinutes: dto.cookingTimeMinutes,
      difficulty: dto.difficulty,
      imageFileId: resolvedImageFileId ?? null,
      categoryId: dto.categoryId,
      authorId: actor.id,
      ingredients: dto.ingredients.map((item) => ({
        name: this.sharedDataService.cleanText(item.name),
        quantity: item.quantity,
        unit: this.sharedDataService.cleanText(item.unit),
      })),
      steps: dto.steps.map((step, index) => ({
        stepNumber: index + 1,
        instruction: this.sharedDataService.cleanText(step.instruction),
      })),
      tagIds: uniqueTagIds,
    });

    return this.findOne(created.id, actor);
  }

  async update(
    id: string,
    dto: UpdateRecipeDto,
    actor: AuthenticatedUser,
  ): Promise<CleanRecipeView> {
    const recipe = this.sharedDataService.ensureExists(
      await this.recipesRepository.findById(id),
      'Recipe',
      id,
    );

    this.sharedDataService.ensureOwnerOrAdmin(
      recipe.authorId,
      actor,
      'You can only edit recipes you created',
    );

    if (dto.categoryId !== undefined) {
      await this.ensureCategoryExists(dto.categoryId);
    }

    const uniqueTagIds =
      dto.tagIds !== undefined
        ? await this.validateAndDeduplicateTags(dto.tagIds)
        : undefined;
    const resolvedImageFileId = await this.resolveRecipeImageFileId(
      dto.imageFileId,
      actor,
    );

    await this.recipesRepository.updateWithRelations(recipe, {
      title:
        dto.title !== undefined
          ? this.sharedDataService.cleanText(dto.title)
          : undefined,
      description:
        dto.description !== undefined
          ? this.sharedDataService.cleanOptionalText(dto.description)
          : undefined,
      cookingTimeMinutes: dto.cookingTimeMinutes,
      difficulty: dto.difficulty,
      imageFileId: resolvedImageFileId,
      categoryId: dto.categoryId,
      ingredients: dto.ingredients?.map((item) => ({
        name: this.sharedDataService.cleanText(item.name),
        quantity: item.quantity,
        unit: this.sharedDataService.cleanText(item.unit),
      })),
      steps: dto.steps?.map((step, index) => ({
        stepNumber: index + 1,
        instruction: this.sharedDataService.cleanText(step.instruction),
      })),
      tagIds: uniqueTagIds,
    });

    return this.findOne(id, actor);
  }

  async updateStatus(
    id: string,
    dto: UpdateRecipeStatusDto,
    actor: AuthenticatedUser,
  ): Promise<CleanRecipeView> {
    const recipe = this.sharedDataService.ensureExists(
      await this.recipesRepository.findById(id),
      'Recipe',
      id,
    );

    await this.recipesRepository.updateInstance(recipe, {
      status: dto.status,
    });
    return this.findOne(id, actor);
  }

  async remove(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<{ deleted: true; id: string }> {
    const recipe = this.sharedDataService.ensureExists(
      await this.recipesRepository.findById(id),
      'Recipe',
      id,
    );

    this.sharedDataService.ensureOwnerOrAdmin(
      recipe.authorId,
      actor,
      'You can only delete recipes you created',
    );

    await this.recipesRepository.deleteWhere({ id: recipe.id });
    return { deleted: true, id: recipe.id };
  }

  private async resolveRecipeImageFileId(
    imageFileId: string | null | undefined,
    actor: AuthenticatedUser,
  ): Promise<string | null | undefined> {
    if (imageFileId === undefined) {
      return undefined;
    }

    if (imageFileId === null) {
      return null;
    }

    if (!this.filesRepository) {
      throw new BadRequestException('File repository is unavailable');
    }

    const file = this.sharedDataService.ensureExists(
      await this.filesRepository.findById(imageFileId),
      'File',
      imageFileId,
    );
    if (file.category !== FileCategory.FOODS) {
      throw new BadRequestException(
        'imageFileId must reference a food image file',
      );
    }
    if (
      file.uploadedById &&
      file.uploadedById !== actor.id &&
      actor.role !== UserRole.ADMIN
    ) {
      throw new ForbiddenException(
        'You can only link food images you uploaded',
      );
    }

    return file.id;
  }

  private async ensureCategoryExists(categoryId: string): Promise<void> {
    const category = await this.categoriesRepository.findById(categoryId);
    if (!category) {
      throw new BadRequestException(
        `Category with ID "${categoryId}" does not exist`,
      );
    }
  }

  private async validateAndDeduplicateTags(
    tagIds: string[],
  ): Promise<string[]> {
    const unique = Array.from(new Set(tagIds));
    if (unique.length === 0) {
      return [];
    }
    const existingTags = await this.tagsRepository.findByIds(unique);
    if (existingTags.length !== unique.length) {
      throw new BadRequestException('One or more tagIds do not exist');
    }
    return unique;
  }

  private toCleanRecipeView(
    recipe: RecipeModel,
    stats: RecipeAggregateStats,
    isFavorited: boolean,
  ): CleanRecipeView {
    const orderedSteps = [...(recipe.steps ?? [])]
      .sort((a, b) => a.stepNumber - b.stepNumber)
      .map((s) => ({
        id: s.id,
        stepNumber: s.stepNumber,
        instruction: s.instruction,
      }));

    return {
      id: recipe.id,
      title: recipe.title,
      description: recipe.description,
      cookingTimeMinutes: recipe.cookingTimeMinutes,
      difficulty: recipe.difficulty,
      imageFileId: recipe.imageFileId ?? null,
      imageUrl: recipe.imageFile?.url ?? null,
      status: recipe.status,
      categoryId: recipe.categoryId,
      authorId: recipe.authorId,
      createdAt: recipe.createdAt,
      updatedAt: recipe.updatedAt,
      author: recipe.author
        ? this.sharedDataService.sanitizeUserSummary(recipe.author)
        : null,
      category: recipe.category
        ? {
            id: recipe.category.id,
            name: recipe.category.name,
            description: recipe.category.description,
          }
        : null,
      ingredients: (recipe.ingredients ?? []).map((ing) => ({
        id: ing.id,
        name: ing.name,
        quantity: ing.quantity,
        unit: ing.unit,
      })),
      steps: orderedSteps,
      tags: (recipe.tags ?? []).map((tag) => ({
        id: tag.id,
        name: tag.name,
      })),
      averageRating: stats.averageRating,
      reviewCount: stats.reviewCount,
      favoriteCount: stats.favoriteCount,
      isFavorited,
    };
  }
}
