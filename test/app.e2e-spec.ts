import {
  Global,
  INestApplication,
  MiddlewareConsumer,
  Module,
  NestModule,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  APP_FILTER,
  APP_GUARD,
  APP_INTERCEPTOR,
  APP_PIPE,
  RouterModule,
} from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppController } from '../src/app.controller';
import { appRoutes } from '../src/app.routes';
import { AppService } from '../src/app.service';
import {
  Difficulty,
  FileCategory,
  RecipeStatus,
  ReportStatus,
  UserRole,
} from '../src/common/enums/domain.enums';
import { GlobalExceptionFilter } from '../src/common/filters/http-exception.filter';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { GuardsPassInterceptor } from '../src/common/interceptors/guards-pass.interceptor';
import { ResponseStructureInterceptor } from '../src/common/interceptors/response-structure.interceptor';
import { AuthenticationMiddleware } from '../src/common/middleware/authentication.middleware';
import { RouteAuthorizationMiddleware } from '../src/common/middleware/route-authorization.middleware';
import { AppValidationPipe } from '../src/common/pipes/validation.pipe';
import jwtConfig from '../src/config/jwt.config';
import { HealthController } from '../src/controllers/health.controller';
import {
  CategoriesRepository,
  FavoritesRepository,
  FilesRepository,
  FollowsRepository,
  RecipesRepository,
  RefreshTokensRepository,
  ReportsRepository,
  ReviewsRepository,
  TagsRepository,
  UsersRepository,
  type CreateRecipeData,
  type RecipeAggregateStats,
  type RecipeCatalogFilter,
  type UpdateRecipeData,
} from '../src/repositories';
import { AdminModule } from '../src/resources/r1-admin/admin.module';
import { MemberModule } from '../src/resources/r2-member/member.module';
import { UserModule } from '../src/resources/r3-user/user.module';
import { PublicModule } from '../src/resources/r4-public/public.module';
import { AuthModule } from '../src/resources/r5-auth/auth.module';
import { FileModule } from '../src/resources/r6-file/file.module';
import { ServicesModule } from '../src/services';

interface MemUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  avatarFileId: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface MemCategory {
  id: string;
  name: string;
  description: string | null;
}
interface MemTag {
  id: string;
  name: string;
}
interface MemRecipe {
  id: string;
  title: string;
  description: string | null;
  cookingTimeMinutes: number;
  difficulty: Difficulty;
  imageFileId: string | null;
  status: RecipeStatus;
  categoryId: string;
  authorId: string;
  createdAt: Date;
  updatedAt: Date;
}
interface MemFile {
  id: string;
  category: FileCategory;
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
  storagePath: string;
  url: string;
  uploadedById: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface MemIngredient {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  recipeId: string;
}
interface MemStep {
  id: string;
  stepNumber: number;
  instruction: string;
  recipeId: string;
}
interface MemReview {
  id: string;
  rating: number | null;
  comment: string | null;
  userId: string;
  recipeId: string;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface MemFavorite {
  userId: string;
  recipeId: string;
  createdAt: Date;
}
interface MemFollow {
  followerId: string;
  followingId: string;
  createdAt: Date;
}
interface MemReport {
  id: string;
  reason: string;
  status: ReportStatus;
  recipeId: string;
  reporterId: string;
  createdAt: Date;
  updatedAt: Date;
}
interface MemRefreshToken {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  revoked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function createInMemoryStore() {
  const files: MemFile[] = [];
  const users: MemUser[] = [];
  const categories: MemCategory[] = [];
  const tags: MemTag[] = [];
  const recipes: MemRecipe[] = [];
  const ingredients: MemIngredient[] = [];
  const steps: MemStep[] = [];
  const recipeTags: Array<{ recipeId: string; tagId: string }> = [];
  const reviews: MemReview[] = [];
  const favorites: MemFavorite[] = [];
  const follows: MemFollow[] = [];
  const reports: MemReport[] = [];
  const refreshTokens: MemRefreshToken[] = [];

  const usersRepo = {
    findByEmail: (email: string) =>
      Promise.resolve(users.find((u) => u.email === email) ?? null),
    findById: (id: string) =>
      Promise.resolve(users.find((u) => u.id === id) ?? null),
    create: (data: {
      name: string;
      email: string;
      passwordHash: string;
      role: UserRole;
    }) => {
      const now = new Date();
      const row: MemUser = {
        id: randomUUID(),
        ...data,
        avatarFileId: null,
        avatarUrl: null,
        createdAt: now,
        updatedAt: now,
      };
      users.push(row);
      return Promise.resolve(row);
    },
    updateInstance: (user: MemUser, patch: Partial<MemUser>) => {
      Object.assign(user, patch, { updatedAt: new Date() });
      return Promise.resolve(user);
    },
    findPaginated: (offset: number, limit: number, search?: string) => {
      const q = search?.toLowerCase();
      const filtered = q
        ? users.filter(
            (u) =>
              u.name.toLowerCase().includes(q) ||
              u.email.toLowerCase().includes(q),
          )
        : users;
      return Promise.resolve({
        rows: filtered.slice(offset, offset + limit),
        count: filtered.length,
      });
    },
    getProfileStats: (userId: string) =>
      Promise.resolve({
        recipeCount: recipes.filter(
          (r) => r.authorId === userId && r.status === RecipeStatus.PUBLISHED,
        ).length,
        followerCount: follows.filter((f) => f.followingId === userId).length,
        followingCount: follows.filter((f) => f.followerId === userId).length,
      }),
  };

  const categoriesRepo = {
    findAllOrdered: () =>
      Promise.resolve(
        [...categories].sort((a, b) => a.name.localeCompare(b.name)),
      ),
    findById: (id: string) =>
      Promise.resolve(categories.find((c) => c.id === id) ?? null),
    findByNameInsensitive: (name: string) =>
      Promise.resolve(
        categories.find((c) => c.name.toLowerCase() === name.toLowerCase()) ??
          null,
      ),
    create: (data: { name: string; description: string | null }) => {
      const row: MemCategory = { id: randomUUID(), ...data };
      categories.push(row);
      return Promise.resolve(row);
    },
    updateInstance: (cat: MemCategory, patch: Partial<MemCategory>) => {
      Object.assign(cat, patch);
      return Promise.resolve(cat);
    },
    deleteWhere: ({ id }: { id: string }) => {
      const idx = categories.findIndex((c) => c.id === id);
      if (idx >= 0) categories.splice(idx, 1);
      return Promise.resolve(idx >= 0 ? 1 : 0);
    },
  };

  const tagsRepo = {
    findAllOrdered: () =>
      Promise.resolve([...tags].sort((a, b) => a.name.localeCompare(b.name))),
    findById: (id: string) =>
      Promise.resolve(tags.find((t) => t.id === id) ?? null),
    findByIds: (ids: string[]) =>
      Promise.resolve(tags.filter((t) => ids.includes(t.id))),
    findByNameInsensitive: (name: string) =>
      Promise.resolve(
        tags.find((t) => t.name.toLowerCase() === name.toLowerCase()) ?? null,
      ),
    create: (data: { name: string }) => {
      const row: MemTag = { id: randomUUID(), ...data };
      tags.push(row);
      return Promise.resolve(row);
    },
    updateInstance: (tag: MemTag, patch: Partial<MemTag>) => {
      Object.assign(tag, patch);
      return Promise.resolve(tag);
    },
    deleteWhere: ({ id }: { id: string }) => {
      const idx = tags.findIndex((t) => t.id === id);
      if (idx >= 0) tags.splice(idx, 1);
      return Promise.resolve(idx >= 0 ? 1 : 0);
    },
  };

  const filesRepo = {
    create: (
      data: Omit<MemFile, 'createdAt' | 'updatedAt'> & { id?: string },
    ) => {
      const now = new Date();
      const row: MemFile = {
        ...data,
        id: data.id ?? randomUUID(),
        createdAt: now,
        updatedAt: now,
      };
      files.push(row);
      return Promise.resolve(row);
    },
    findById: (id: string) =>
      Promise.resolve(files.find((f) => f.id === id) ?? null),
    findByCategoryAndFilename: (category: FileCategory, filename: string) =>
      Promise.resolve(
        files.find((f) => f.category === category && f.filename === filename) ??
          null,
      ),
    findByUrl: (url: string) =>
      Promise.resolve(files.find((f) => f.url === url) ?? null),
    deleteWhere: ({ id }: { id: string }) => {
      const idx = files.findIndex((f) => f.id === id);
      if (idx >= 0) files.splice(idx, 1);
      return Promise.resolve(idx >= 0 ? 1 : 0);
    },
  };

  const hydrateRecipe = (r: MemRecipe) => ({
    ...r,
    imageFile: r.imageFileId
      ? (files.find((f) => f.id === r.imageFileId) ?? null)
      : null,
    author: users.find((u) => u.id === r.authorId),
    category: categories.find((c) => c.id === r.categoryId),
    ingredients: ingredients.filter((i) => i.recipeId === r.id),
    steps: steps
      .filter((s) => s.recipeId === r.id)
      .sort((a, b) => a.stepNumber - b.stepNumber),
    tags: recipeTags
      .filter((rt) => rt.recipeId === r.id)
      .map((rt) => tags.find((t) => t.id === rt.tagId))
      .filter((t): t is MemTag => Boolean(t)),
  });

  const getAggregateStats = (recipeIds: string[]) => {
    const map = new Map<string, RecipeAggregateStats>();
    for (const id of recipeIds) {
      const recReviews = reviews.filter(
        (rev) =>
          rev.recipeId === id &&
          rev.parentId === null &&
          typeof rev.rating === 'number',
      );
      const avg = recReviews.length
        ? Number(
            (
              recReviews.reduce((s, r) => s + Number(r.rating ?? 0), 0) /
              recReviews.length
            ).toFixed(2),
          )
        : 0;
      map.set(id, {
        averageRating: avg,
        reviewCount: recReviews.length,
        favoriteCount: favorites.filter((f) => f.recipeId === id).length,
      });
    }
    return Promise.resolve(map);
  };

  const recipesRepo = {
    findById: (id: string) =>
      Promise.resolve(recipes.find((r) => r.id === id) ?? null),
    findDetailById: (id: string) => {
      const found = recipes.find((r) => r.id === id);
      return Promise.resolve(found ? hydrateRecipe(found) : null);
    },
    findCatalog: async (filter: RecipeCatalogFilter) => {
      let list = [...recipes];
      if (filter.status) list = list.filter((r) => r.status === filter.status);
      if (filter.categoryId)
        list = list.filter((r) => r.categoryId === filter.categoryId);
      if (filter.tagId) {
        const tagged = new Set(
          recipeTags
            .filter((rt) => rt.tagId === filter.tagId)
            .map((rt) => rt.recipeId),
        );
        list = list.filter((r) => tagged.has(r.id));
      }
      if (filter.difficulty)
        list = list.filter((r) => r.difficulty === filter.difficulty);
      if (filter.authorId)
        list = list.filter((r) => r.authorId === filter.authorId);
      if (filter.savedByUserId) {
        const saved = new Set(
          favorites
            .filter((f) => f.userId === filter.savedByUserId)
            .map((f) => f.recipeId),
        );
        list = list.filter((r) => saved.has(r.id));
      }
      if (filter.q) {
        const q = filter.q.toLowerCase();
        list = list.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            (r.description ?? '').toLowerCase().includes(q) ||
            ingredients.some(
              (i) => i.recipeId === r.id && i.name.toLowerCase().includes(q),
            ),
        );
      }
      const statsMap = await getAggregateStats(list.map((r) => r.id));
      list.sort((a, b) => {
        if (filter.sort === 'time')
          return a.cookingTimeMinutes - b.cookingTimeMinutes;
        if (filter.sort === 'rating')
          return (
            (statsMap.get(b.id)?.averageRating ?? 0) -
            (statsMap.get(a.id)?.averageRating ?? 0)
          );
        if (filter.sort === 'saves')
          return (
            (statsMap.get(b.id)?.favoriteCount ?? 0) -
            (statsMap.get(a.id)?.favoriteCount ?? 0)
          );
        return b.createdAt.getTime() - a.createdAt.getTime();
      });
      const count = list.length;
      const paged = list
        .slice(filter.offset, filter.offset + filter.limit)
        .map(hydrateRecipe);
      return {
        rows: paged,
        count,
        statsByRecipeId: statsMap,
        favoritedRecipeIds: new Set<string>(),
      };
    },
    getAggregateStats,
    isRecipeFavoritedByUser: (recipeId: string, userId?: string) =>
      Promise.resolve(
        Boolean(
          userId &&
          favorites.some((f) => f.recipeId === recipeId && f.userId === userId),
        ),
      ),
    getUserFavoritedSet: (recipeIds: string[], userId?: string) => {
      if (!userId) return Promise.resolve(new Set<string>());
      return Promise.resolve(
        new Set(
          favorites
            .filter(
              (f) => f.userId === userId && recipeIds.includes(f.recipeId),
            )
            .map((f) => f.recipeId),
        ),
      );
    },
    createWithRelations: (data: CreateRecipeData) => {
      const now = new Date();
      const recipe: MemRecipe = {
        id: randomUUID(),
        title: data.title,
        description: data.description,
        cookingTimeMinutes: data.cookingTimeMinutes,
        difficulty: data.difficulty,
        imageFileId: data.imageFileId ?? null,
        status: RecipeStatus.PUBLISHED,
        categoryId: data.categoryId,
        authorId: data.authorId,
        createdAt: now,
        updatedAt: now,
      };
      recipes.push(recipe);
      for (const ing of data.ingredients) {
        ingredients.push({ id: randomUUID(), ...ing, recipeId: recipe.id });
      }
      for (const st of data.steps) {
        steps.push({ id: randomUUID(), ...st, recipeId: recipe.id });
      }
      for (const tagId of data.tagIds) {
        recipeTags.push({ recipeId: recipe.id, tagId });
      }
      return Promise.resolve(recipe);
    },
    updateWithRelations: (recipe: MemRecipe, data: UpdateRecipeData) => {
      if (data.title !== undefined) recipe.title = data.title;
      if (data.description !== undefined) recipe.description = data.description;
      if (data.cookingTimeMinutes !== undefined)
        recipe.cookingTimeMinutes = data.cookingTimeMinutes;
      if (data.difficulty !== undefined) recipe.difficulty = data.difficulty;
      if (data.imageFileId !== undefined) recipe.imageFileId = data.imageFileId;
      if (data.categoryId !== undefined) recipe.categoryId = data.categoryId;
      recipe.updatedAt = new Date();

      if (data.ingredients !== undefined) {
        for (let i = ingredients.length - 1; i >= 0; i--) {
          if (ingredients[i].recipeId === recipe.id) ingredients.splice(i, 1);
        }
        for (const ing of data.ingredients) {
          ingredients.push({ id: randomUUID(), ...ing, recipeId: recipe.id });
        }
      }
      if (data.steps !== undefined) {
        for (let i = steps.length - 1; i >= 0; i--) {
          if (steps[i].recipeId === recipe.id) steps.splice(i, 1);
        }
        for (const st of data.steps) {
          steps.push({ id: randomUUID(), ...st, recipeId: recipe.id });
        }
      }
      if (data.tagIds !== undefined) {
        for (let i = recipeTags.length - 1; i >= 0; i--) {
          if (recipeTags[i].recipeId === recipe.id) recipeTags.splice(i, 1);
        }
        for (const tagId of data.tagIds) {
          recipeTags.push({ recipeId: recipe.id, tagId });
        }
      }
      return Promise.resolve(recipe);
    },
    updateInstance: (recipe: MemRecipe, patch: Partial<MemRecipe>) => {
      Object.assign(recipe, patch, { updatedAt: new Date() });
      return Promise.resolve(recipe);
    },
    deleteWhere: ({ id }: { id: string }) => {
      const idx = recipes.findIndex((r) => r.id === id);
      if (idx >= 0) recipes.splice(idx, 1);
      return Promise.resolve(idx >= 0 ? 1 : 0);
    },
  };

  const reviewsRepo = {
    findByRecipeId: (recipeId: string) =>
      Promise.resolve(
        reviews
          .filter((r) => r.recipeId === recipeId)
          .map((r) => ({
            ...r,
            user: users.find((u) => u.id === r.userId),
          })),
      ),
    findByIdWithUser: (id: string) => {
      const found = reviews.find((r) => r.id === id);
      return Promise.resolve(
        found
          ? { ...found, user: users.find((u) => u.id === found.userId) }
          : null,
      );
    },
    findByUserAndRecipe: (userId: string, recipeId: string) => {
      const found = reviews.find(
        (r) => r.userId === userId && r.recipeId === recipeId,
      );
      return Promise.resolve(
        found
          ? { ...found, user: users.find((u) => u.id === found.userId) }
          : null,
      );
    },
    findById: (id: string) =>
      Promise.resolve(reviews.find((r) => r.id === id) ?? null),
    create: (data: {
      rating: number | null;
      comment: string | null;
      userId: string;
      recipeId: string;
      parentId?: string | null;
    }) => {
      const now = new Date();
      const row: MemReview = {
        id: randomUUID(),
        rating: data.rating ?? null,
        comment: data.comment,
        userId: data.userId,
        recipeId: data.recipeId,
        parentId: data.parentId ?? null,
        createdAt: now,
        updatedAt: now,
      };
      reviews.push(row);
      return Promise.resolve(row);
    },
    updateInstance: (rev: MemReview, patch: Partial<MemReview>) => {
      const target = reviews.find((r) => r.id === rev.id) ?? rev;
      Object.assign(target, patch, { updatedAt: new Date() });
      return Promise.resolve(target);
    },
    deleteWhere: ({ id }: { id: string }) => {
      const idsToDelete = new Set<string>([id]);
      let added = true;
      while (added) {
        added = false;
        for (const r of reviews) {
          if (
            r.parentId &&
            idsToDelete.has(r.parentId) &&
            !idsToDelete.has(r.id)
          ) {
            idsToDelete.add(r.id);
            added = true;
          }
        }
      }
      let deletedCount = 0;
      for (let i = reviews.length - 1; i >= 0; i--) {
        if (idsToDelete.has(reviews[i].id)) {
          reviews.splice(i, 1);
          deletedCount += 1;
        }
      }
      return Promise.resolve(deletedCount);
    },
  };

  const favoritesRepo = {
    findUserFavorites: (userId: string) =>
      Promise.resolve(
        favorites
          .filter((f) => f.userId === userId)
          .map((f) => {
            const recipe = recipes.find((r) => r.id === f.recipeId);
            return {
              ...f,
              recipe: recipe
                ? {
                    ...recipe,
                    author: users.find((u) => u.id === recipe.authorId),
                    category: categories.find(
                      (c) => c.id === recipe.categoryId,
                    ),
                  }
                : undefined,
            };
          }),
      ),
    findOneByUserAndRecipe: (userId: string, recipeId: string) =>
      Promise.resolve(
        favorites.find((f) => f.userId === userId && f.recipeId === recipeId) ??
          null,
      ),
    countByRecipe: (recipeId: string) =>
      Promise.resolve(favorites.filter((f) => f.recipeId === recipeId).length),
    create: (data: { userId: string; recipeId: string }) => {
      const row: MemFavorite = { ...data, createdAt: new Date() };
      favorites.push(row);
      return Promise.resolve(row);
    },
    deleteWhere: ({
      userId,
      recipeId,
    }: {
      userId: string;
      recipeId: string;
    }) => {
      const idx = favorites.findIndex(
        (f) => f.userId === userId && f.recipeId === recipeId,
      );
      if (idx >= 0) favorites.splice(idx, 1);
      return Promise.resolve(idx >= 0 ? 1 : 0);
    },
  };

  const followsRepo = {
    findPair: (followerId: string, followingId: string) =>
      Promise.resolve(
        follows.find(
          (f) => f.followerId === followerId && f.followingId === followingId,
        ) ?? null,
      ),
    countFollowers: (userId: string) =>
      Promise.resolve(follows.filter((f) => f.followingId === userId).length),
    findFollowers: (userId: string) =>
      Promise.resolve(
        follows
          .filter((f) => f.followingId === userId)
          .map((f) => ({
            ...f,
            follower: users.find((u) => u.id === f.followerId),
          })),
      ),
    findFollowing: (userId: string) =>
      Promise.resolve(
        follows
          .filter((f) => f.followerId === userId)
          .map((f) => ({
            ...f,
            following: users.find((u) => u.id === f.followingId),
          })),
      ),
    create: (data: { followerId: string; followingId: string }) => {
      const row: MemFollow = { ...data, createdAt: new Date() };
      follows.push(row);
      return Promise.resolve(row);
    },
    deleteWhere: ({
      followerId,
      followingId,
    }: {
      followerId: string;
      followingId: string;
    }) => {
      const idx = follows.findIndex(
        (f) => f.followerId === followerId && f.followingId === followingId,
      );
      if (idx >= 0) follows.splice(idx, 1);
      return Promise.resolve(idx >= 0 ? 1 : 0);
    },
  };

  const reportsRepo = {
    create: (data: {
      recipeId: string;
      reporterId: string;
      reason: string;
      status: ReportStatus;
    }) => {
      const now = new Date();
      const row: MemReport = {
        id: randomUUID(),
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      reports.push(row);
      return Promise.resolve(row);
    },
    findDetailById: (id: string) => {
      const found = reports.find((r) => r.id === id);
      if (!found) return Promise.resolve(null);
      return Promise.resolve({
        ...found,
        recipe: recipes.find((rec) => rec.id === found.recipeId),
        reporter: users.find((u) => u.id === found.reporterId),
      });
    },
    findModerationQueue: (
      offset: number,
      limit: number,
      status?: ReportStatus,
    ) => {
      const filtered = status
        ? reports.filter((r) => r.status === status)
        : reports;
      const hydrated = filtered.slice(offset, offset + limit).map((found) => ({
        ...found,
        recipe: recipes.find((rec) => rec.id === found.recipeId),
        reporter: users.find((u) => u.id === found.reporterId),
      }));
      return Promise.resolve({ rows: hydrated, count: filtered.length });
    },
    resolveAndHideRecipe: (report: MemReport, recipeId: string) => {
      const rec = recipes.find((r) => r.id === recipeId);
      if (rec) rec.status = RecipeStatus.HIDDEN;
      const rep = reports.find((r) => r.id === report.id) ?? report;
      rep.status = ReportStatus.RESOLVED;
      rep.updatedAt = new Date();
      return Promise.resolve(rep);
    },
    updateInstance: (report: MemReport, patch: Partial<MemReport>) => {
      const rep = reports.find((r) => r.id === report.id) ?? report;
      Object.assign(rep, patch, { updatedAt: new Date() });
      return Promise.resolve(rep);
    },
  };

  const refreshTokensRepo = {
    findByTokenHash: (tokenHash: string) =>
      Promise.resolve(
        refreshTokens.find((rt) => rt.tokenHash === tokenHash) ?? null,
      ),
    create: (data: {
      tokenHash: string;
      userId: string;
      expiresAt: Date;
      revoked?: boolean;
    }) => {
      const now = new Date();
      const row: MemRefreshToken = {
        id: randomUUID(),
        tokenHash: data.tokenHash,
        userId: data.userId,
        expiresAt: data.expiresAt,
        revoked: data.revoked ?? false,
        createdAt: now,
        updatedAt: now,
      };
      refreshTokens.push(row);
      return Promise.resolve(row);
    },
    markRevokedIfActive: (id: string) => {
      const row = refreshTokens.find((rt) => rt.id === id && !rt.revoked);
      if (!row) return Promise.resolve(0);
      row.revoked = true;
      row.updatedAt = new Date();
      return Promise.resolve(1);
    },
    revokeByTokenHash: (tokenHash: string) => {
      const row = refreshTokens.find(
        (rt) => rt.tokenHash === tokenHash && !rt.revoked,
      );
      if (!row) return Promise.resolve(0);
      row.revoked = true;
      row.updatedAt = new Date();
      return Promise.resolve(1);
    },
    revokeAllForUser: (userId: string) => {
      let count = 0;
      for (const row of refreshTokens) {
        if (row.userId === userId && !row.revoked) {
          row.revoked = true;
          row.updatedAt = new Date();
          count += 1;
        }
      }
      return Promise.resolve(count);
    },
    withTransaction: <R>(cb: (transaction: unknown) => Promise<R>) =>
      cb(undefined),
  };

  return {
    files,
    users,
    refreshTokens,
    filesRepo,
    usersRepo,
    refreshTokensRepo,
    categoriesRepo,
    tagsRepo,
    recipesRepo,
    reviewsRepo,
    favoritesRepo,
    followsRepo,
    reportsRepo,
  };
}

describe('CookShare 4-Role API Full Flowchart Pipeline (e2e)', () => {
  let app: INestApplication<App>;
  let store: ReturnType<typeof createInMemoryStore>;
  let authUserToken: string;
  let memberToken: string;
  let secondMemberToken: string;
  let adminToken: string;
  let categoryId: string;
  let tagId: string;
  let recipeId: string;
  let reviewId: string;
  let reportId: string;
  let tempUploadDir: string;
  let previousUploadDir: string | undefined;

  beforeAll(async () => {
    previousUploadDir = process.env.UPLOAD_DIR;
    tempUploadDir = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), 'cookshare-files-e2e-'),
    );
    process.env.UPLOAD_DIR = tempUploadDir;
    store = createInMemoryStore();

    const mockRepositories = [
      { provide: FilesRepository, useValue: store.filesRepo },
      { provide: UsersRepository, useValue: store.usersRepo },
      { provide: RefreshTokensRepository, useValue: store.refreshTokensRepo },
      { provide: CategoriesRepository, useValue: store.categoriesRepo },
      { provide: TagsRepository, useValue: store.tagsRepo },
      { provide: RecipesRepository, useValue: store.recipesRepo },
      { provide: ReviewsRepository, useValue: store.reviewsRepo },
      { provide: FavoritesRepository, useValue: store.favoritesRepo },
      { provide: FollowsRepository, useValue: store.followsRepo },
      { provide: ReportsRepository, useValue: store.reportsRepo },
    ];

    @Global()
    @Module({
      providers: mockRepositories,
      exports: mockRepositories,
    })
    class TestRepositoriesModule {}

    @Module({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, load: [jwtConfig] }),
        TestRepositoriesModule,
        ServicesModule,
        AdminModule,
        MemberModule,
        UserModule,
        PublicModule,
        AuthModule,
        FileModule,
        RouterModule.register(appRoutes),
      ],
      controllers: [AppController, HealthController],
      providers: [
        AppService,
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_INTERCEPTOR, useClass: GuardsPassInterceptor },
        { provide: APP_INTERCEPTOR, useClass: ResponseStructureInterceptor },
        { provide: APP_PIPE, useClass: AppValidationPipe },
      ],
    })
    class TestPipelineModule implements NestModule {
      configure(consumer: MiddlewareConsumer): void {
        consumer
          .apply(AuthenticationMiddleware, RouteAuthorizationMiddleware)
          .forRoutes('{*path}');
      }
    }

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [TestPipelineModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (previousUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = previousUploadDir;
    }
    if (tempUploadDir) {
      await fs.promises.rm(tempUploadDir, { recursive: true, force: true });
    }
  });

  it('Public root / and /health return unified Response Structure', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        success: true,
        statusCode: 200,
        data: 'Hello World!',
        path: '/',
      }),
    );

    const health = await request(app.getHttpServer())
      .get('/health')
      .expect(200);
    expect((health.body as { data: { status: string } }).data.status).toBe(
      'ok',
    );
  });

  it('Auth resource (/api/v1/auth/*) registers Auth User, checks 400/409/401, /auth/me, and Admin promotes Member', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ name: '', email: 'bad', password: '123' })
      .expect(400);

    const regUser = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Sokha AuthUser',
        email: 'sokha@test.kh',
        password: 'Password123!',
      })
      .expect(201);
    const regUserBody = regUser.body as {
      data: {
        accessToken: string;
        user: { role: string; passwordHash?: string };
      };
    };
    expect(regUserBody.data.user.role).toBe(UserRole.USER);
    expect(regUserBody.data.user.passwordHash).toBeUndefined();
    authUserToken = regUserBody.data.accessToken;

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Victor Member',
        email: 'victor@test.kh',
        password: 'Password123!',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Sophea Member',
        email: 'sophea@test.kh',
        password: 'Password123!',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Admin Dara',
        email: 'admin@test.kh',
        password: 'Password123!',
      })
      .expect(201);

    const adminRecord = store.users.find((u) => u.email === 'admin@test.kh')!;
    adminRecord.role = UserRole.ADMIN;

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.kh', password: 'Password123!' })
      .expect(200);
    adminToken = (adminLogin.body as { data: { accessToken: string } }).data
      .accessToken;

    const victorId = store.users.find((u) => u.email === 'victor@test.kh')!.id;
    const sopheaId = store.users.find((u) => u.email === 'sophea@test.kh')!.id;

    // Admin promotes Victor and Sophea from USER to MEMBER via /api/v1/admin/users/:id/role
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${victorId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: UserRole.MEMBER })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/users/${sopheaId}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: UserRole.MEMBER })
      .expect(200);

    const victorLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'victor@test.kh', password: 'Password123!' })
      .expect(200);
    memberToken = (victorLogin.body as { data: { accessToken: string } }).data
      .accessToken;

    const sopheaLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sophea@test.kh', password: 'Password123!' })
      .expect(200);
    secondMemberToken = (sopheaLogin.body as { data: { accessToken: string } })
      .data.accessToken;

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Dup',
        email: 'SOKHA@test.kh',
        password: 'Password123!',
      })
      .expect(409);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sokha@test.kh', password: 'wrong-password' })
      .expect(401);

    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    const authMe = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(200);
    expect((authMe.body as { data: { email: string } }).data.email).toBe(
      'sokha@test.kh',
    );

    await request(app.getHttpServer()).get('/api/v1/user/me').expect(401);

    const me = await request(app.getHttpServer())
      .get('/api/v1/user/me')
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(200);
    expect((me.body as { data: { email: string } }).data.email).toBe(
      'sokha@test.kh',
    );
  });

  it('4-Role Route Authorization enforces 403 across /api/v1/user, /api/v1/member, and /api/v1/admin', async () => {
    // Public (no token) rejected with 401 on /api/v1/user, /api/v1/member, /api/v1/admin
    await request(app.getHttpServer())
      .get('/api/v1/user/favorites')
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/member/recipes')
      .expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/users').expect(401);

    // USER (Auth User) rejected with 403 on /api/v1/member and /api/v1/admin
    await request(app.getHttpServer())
      .get('/api/v1/member/recipes')
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(403);

    // MEMBER rejected with 403 on /api/v1/admin
    await request(app.getHttpServer())
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ name: 'Khmer Traditional' })
      .expect(403);

    // ADMIN succeeds on /api/v1/admin/categories and /api/v1/admin/tags
    const catRes = await request(app.getHttpServer())
      .post('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Khmer Traditional', description: 'Heritage dishes' })
      .expect(201);
    categoryId = (catRes.body as { data: { id: string } }).data.id;

    const tagRes = await request(app.getHttpServer())
      .post('/api/v1/admin/tags')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Authentic Khmer' })
      .expect(201);
    tagId = (tagRes.body as { data: { id: string } }).data.id;
  });

  it('Member (/api/v1/member/recipes) creates/updates recipes; Public (/api/v1/public/recipes) searches & paginates', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/member/recipes')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ title: 'Invalid', extraField: true })
      .expect(400);

    const created = await request(app.getHttpServer())
      .post('/api/v1/member/recipes')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        title: 'Samlor Korko',
        description: 'Classic green kroeung soup',
        cookingTimeMinutes: 45,
        difficulty: 'MEDIUM',
        categoryId,
        ingredients: [
          { name: 'Green Kroeung paste', quantity: 3, unit: 'tbsp' },
        ],
        steps: [
          { instruction: 'Saute kroeung paste until fragrant.' },
          { instruction: 'Simmer vegetables and fish gently.' },
        ],
        tagIds: [tagId],
      })
      .expect(201);

    const createdBody = created.body as {
      data: { id: string; steps: Array<{ stepNumber: number }> };
    };
    recipeId = createdBody.data.id;
    expect(createdBody.data.steps[0].stepNumber).toBe(1);
    expect(createdBody.data.steps[1].stepNumber).toBe(2);

    const search = await request(app.getHttpServer())
      .get('/api/v1/public/recipes?q=kroeung&page=1&limit=9')
      .expect(200);
    const searchBody = search.body as {
      data: unknown[];
      meta: { totalItems: number };
    };
    expect(searchBody.data).toHaveLength(1);
    expect(searchBody.meta.totalItems).toBe(1);

    await request(app.getHttpServer())
      .get('/api/v1/public/recipes?page=0&limit=500')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/public/recipes/not-a-uuid')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/public/recipes/11111111-1111-4111-8111-111111111111')
      .expect(404);

    // Non-owner Member blocked with 403
    await request(app.getHttpServer())
      .patch(`/api/v1/member/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${secondMemberToken}`)
      .send({ title: 'Hijacked' })
      .expect(403);

    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/member/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ cookingTimeMinutes: 50 })
      .expect(200);
    expect(
      (updated.body as { data: { cookingTimeMinutes: number } }).data
        .cookingTimeMinutes,
    ).toBe(50);
  });

  it('Auth User (/api/v1/user/*) reviews, bookmarks, follows, reports; Admin (/api/v1/admin/*) moderates', async () => {
    const rev1 = await request(app.getHttpServer())
      .post(`/api/v1/user/recipes/${recipeId}/reviews`)
      .set('Authorization', `Bearer ${authUserToken}`)
      .send({ rating: 4, comment: 'Tasty!' })
      .expect(201);
    reviewId = (rev1.body as { data: { id: string } }).data.id;

    // Same user can post more than one comment/review on the same recipe
    const rev2 = await request(app.getHttpServer())
      .post(`/api/v1/user/recipes/${recipeId}/reviews`)
      .set('Authorization', `Bearer ${authUserToken}`)
      .send({ rating: 5, comment: 'Made it again and loved it!' })
      .expect(201);
    const rev2Body = rev2.body as {
      data: { id: string; rating: number | null; parentId: string | null };
    };
    expect(rev2Body.data.id).not.toBe(reviewId);
    expect(rev2Body.data.rating).toBe(5);
    expect(rev2Body.data.parentId).toBeNull();

    // Reply to a comment using unary parentId (rating omitted/null)
    const reply1 = await request(app.getHttpServer())
      .post(`/api/v1/user/recipes/${recipeId}/reviews`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        rating: null,
        comment: 'Glad you enjoyed it!',
        parentId: reviewId,
      })
      .expect(201);
    const reply1Id = (
      reply1.body as {
        data: { id: string; parentId: string | null; rating: number | null };
      }
    ).data.id;
    expect(
      (reply1.body as { data: { parentId: string | null } }).data.parentId,
    ).toBe(reviewId);
    expect(
      (reply1.body as { data: { rating: number | null } }).data.rating,
    ).toBeNull();

    // Nested reply to a reply via /:parentId/replies
    const nestedReply = await request(app.getHttpServer())
      .post(`/api/v1/user/recipes/${recipeId}/reviews/${reply1Id}/replies`)
      .set('Authorization', `Bearer ${authUserToken}`)
      .send({ comment: 'Thanks for sharing the recipe!' })
      .expect(201);
    expect(
      (nestedReply.body as { data: { parentId: string | null } }).data.parentId,
    ).toBe(reply1Id);

    // Public reviews endpoint returns nested unary tree and accurate rating average (4+5)/2 = 4.5
    const reviewsTreeRes = await request(app.getHttpServer())
      .get(`/api/v1/public/recipes/${recipeId}/reviews`)
      .expect(200);
    const reviewsTreeBody = reviewsTreeRes.body as {
      data: {
        averageRating: number;
        reviewCount: number;
        commentCount: number;
        items: Array<{
          id: string;
          replies: Array<{ id: string; replies: Array<{ id: string }> }>;
        }>;
      };
    };
    expect(reviewsTreeBody.data.averageRating).toBe(4.5);
    expect(reviewsTreeBody.data.reviewCount).toBe(2);
    expect(reviewsTreeBody.data.commentCount).toBe(4);
    const firstThread = reviewsTreeBody.data.items.find(
      (item) => item.id === reviewId,
    );
    expect(firstThread?.replies).toHaveLength(1);
    expect(firstThread?.replies[0].replies).toHaveLength(1);

    // Non-owner cannot delete someone else's comment; owner can delete their own
    await request(app.getHttpServer())
      .delete(`/api/v1/user/recipes/${recipeId}/reviews/${reply1Id}`)
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .delete(`/api/v1/user/recipes/${recipeId}/reviews/${reply1Id}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(200);

    const fav = await request(app.getHttpServer())
      .post(`/api/v1/user/recipes/${recipeId}/favorite`)
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(200);
    expect((fav.body as { data: { favorited: boolean } }).data.favorited).toBe(
      true,
    );

    const favList = await request(app.getHttpServer())
      .get('/api/v1/user/favorites')
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(200);
    expect((favList.body as { data: unknown[] }).data).toHaveLength(1);

    const sokhaId = store.users.find((u) => u.email === 'sokha@test.kh')!.id;
    const victorId = store.users.find((u) => u.email === 'victor@test.kh')!.id;

    await request(app.getHttpServer())
      .post(`/api/v1/user/chefs/${sokhaId}/follow`)
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(400);

    const followRes = await request(app.getHttpServer())
      .post(`/api/v1/user/chefs/${victorId}/follow`)
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(200);
    expect(
      (followRes.body as { data: { following: boolean } }).data.following,
    ).toBe(true);

    const repRes = await request(app.getHttpServer())
      .post(`/api/v1/user/recipes/${recipeId}/report`)
      .set('Authorization', `Bearer ${authUserToken}`)
      .send({
        violationCategory: 'Safety',
        reason: 'Needs cooking temp details',
      })
      .expect(201);
    reportId = (repRes.body as { data: { id: string } }).data.id;

    const queue = await request(app.getHttpServer())
      .get('/api/v1/admin/moderation?status=PENDING')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect((queue.body as { data: unknown[] }).data).toHaveLength(1);

    const hiddenRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/moderation/${reportId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'HIDE_RECIPE' })
      .expect(200);
    const hiddenBody = hiddenRes.body as {
      data: { status: string; recipe: { status: string } };
    };
    expect(hiddenBody.data.status).toBe('RESOLVED');
    expect(hiddenBody.data.recipe.status).toBe('HIDDEN');

    await request(app.getHttpServer())
      .get(`/api/v1/public/recipes/${recipeId}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/api/v1/admin/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/api/v1/admin/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('Hybrid Auth rotates HttpOnly refresh_token cookie, detects reuse across sessions, and revokes on logout', async () => {
    const extractSetCookie = (
      headers: Record<string, string | string[] | undefined>,
      cookieName: string,
    ): string => {
      const raw = headers['set-cookie'];
      const list = Array.isArray(raw)
        ? raw
        : typeof raw === 'string'
          ? [raw]
          : [];
      const found = list.find((entry) => entry.startsWith(`${cookieName}=`));
      if (!found) {
        throw new Error(`Expected Set-Cookie for "${cookieName}"`);
      }
      return found;
    };

    const sokhaUser = store.users.find((u) => u.email === 'sokha@test.kh')!;
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sokha@test.kh', password: 'Password123!' })
      .expect(200);

    const setCookie1 = extractSetCookie(loginRes.headers, 'refresh_token');
    expect(setCookie1).toContain('HttpOnly');
    expect(setCookie1).toContain('SameSite=Strict');
    expect(setCookie1).toContain('Path=/api/v1/auth');
    const cookie1 = setCookie1.split(';')[0];

    // Missing cookie -> 401
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').expect(401);

    // Valid cookie -> rotates refresh token and mints new accessToken
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie1)
      .expect(200);

    const rotatedAccessToken = (
      refreshRes.body as { data: { accessToken: string } }
    ).data.accessToken;
    expect(rotatedAccessToken).toBeTruthy();

    const setCookie2 = extractSetCookie(refreshRes.headers, 'refresh_token');
    const cookie2 = setCookie2.split(';')[0];
    expect(cookie2).not.toBe(cookie1);

    // Rotated accessToken works immediately on protected routes
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${rotatedAccessToken}`)
      .expect(200);

    // Reuse attack: replaying old cookie1 -> 401 AND revokes all tokens for sokha
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie1)
      .expect(401);

    const activeUserTokensAfterReuse = store.refreshTokens.filter(
      (rt) => rt.userId === sokhaUser.id && !rt.revoked,
    );
    expect(activeUserTokensAfterReuse).toHaveLength(0);

    // Even the replacement cookie2 is now revoked after reuse detection
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie2)
      .expect(401);

    // Fresh login + logout revokes cookie3 in DB and clears cookie header
    const freshLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'sokha@test.kh', password: 'Password123!' })
      .expect(200);
    const cookie3 = extractSetCookie(freshLogin.headers, 'refresh_token').split(
      ';',
    )[0];

    const logoutRes = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookie3)
      .expect(200);
    expect(
      (logoutRes.body as { data: { loggedOut: boolean } }).data.loggedOut,
    ).toBe(true);

    const clearedCookie = extractSetCookie(logoutRes.headers, 'refresh_token');
    expect(clearedCookie).toContain('refresh_token=;');

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie3)
      .expect(401);
  });

  it('Public (/api/v1/public/recipes) is capped at 12 recipes while authenticated users query all recipes', async () => {
    const authorId = store.users.find((u) => u.email === 'sokha@test.kh')!.id;
    for (let i = 1; i <= 15; i += 1) {
      await store.recipesRepo.createWithRelations({
        title: `Bulk Catalog Recipe ${i}`,
        description: `Sample description ${i}`,
        cookingTimeMinutes: 10 + i,
        difficulty: Difficulty.EASY,
        imageFileId: null,
        categoryId,
        authorId,
        ingredients: [{ name: 'Salt', quantity: 1, unit: 'tsp' }],
        steps: [{ stepNumber: 1, instruction: 'Cook well.' }],
        tagIds: [],
      });
    }

    const publicDefaultRes = await request(app.getHttpServer())
      .get('/api/v1/public/recipes')
      .expect(200);
    const publicDefaultBody = publicDefaultRes.body as {
      data: unknown[];
      meta: { totalItems: number; limit: number; hasNext: boolean };
    };
    expect(publicDefaultBody.data).toHaveLength(12);
    expect(publicDefaultBody.meta.totalItems).toBe(12);
    expect(publicDefaultBody.meta.limit).toBe(12);
    expect(publicDefaultBody.meta.hasNext).toBe(false);

    const publicOversizedRes = await request(app.getHttpServer())
      .get('/api/v1/public/recipes?page=1&limit=30')
      .expect(200);
    expect((publicOversizedRes.body as { data: unknown[] }).data).toHaveLength(
      12,
    );

    const publicPage2Res = await request(app.getHttpServer())
      .get('/api/v1/public/recipes?page=2&limit=12')
      .expect(200);
    expect((publicPage2Res.body as { data: unknown[] }).data).toHaveLength(0);

    const authAllRes = await request(app.getHttpServer())
      .get('/api/v1/public/recipes?page=1&limit=30')
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(200);
    const authAllBody = authAllRes.body as {
      data: unknown[];
      meta: { totalItems: number; limit: number };
    };
    expect(authAllBody.data.length).toBeGreaterThan(12);
    expect(authAllBody.meta.totalItems).toBeGreaterThan(12);
    expect(authAllBody.meta.limit).toBe(30);
  });

  it('File resource (/api/v1/file/*) uploads/serves user avatars and food recipe images with RBAC & signature checks', async () => {
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const jpgBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

    // Unauthenticated uploads rejected with 401
    await request(app.getHttpServer())
      .post('/api/v1/file/user')
      .attach('file', pngBytes, {
        filename: 'avatar.png',
        contentType: 'image/png',
      })
      .expect(401);

    // USER role blocked from uploading food images (403)
    await request(app.getHttpServer())
      .post('/api/v1/file/food')
      .set('Authorization', `Bearer ${authUserToken}`)
      .attach('file', jpgBytes, {
        filename: 'food.jpg',
        contentType: 'image/jpeg',
      })
      .expect(403);

    // Spoofed file content rejected with 400
    await request(app.getHttpServer())
      .post('/api/v1/file/food')
      .set('Authorization', `Bearer ${memberToken}`)
      .attach('file', Buffer.from('not-an-image'), {
        filename: 'fake.png',
        contentType: 'image/png',
      })
      .expect(400);

    // Authenticated USER uploads avatar image (accepts "file" or "image" form fields)
    const userUploadRes = await request(app.getHttpServer())
      .post('/api/v1/file/user')
      .set('Authorization', `Bearer ${authUserToken}`)
      .attach('file', pngBytes, {
        filename: 'avatar.png',
        contentType: 'image/png',
      })
      .expect(200);

    const userUploadBody = userUploadRes.body as {
      data: {
        file: { id: string; filename: string; url: string };
        user: { avatarFileId: string | null; avatarUrl: string | null };
      };
    };
    expect(userUploadBody.data.file.id).toBeDefined();
    expect(userUploadBody.data.file.url).toMatch(
      /^\/api\/v1\/file\/users\/.+\.png$/,
    );
    expect(userUploadBody.data.user.avatarFileId).toBe(
      userUploadBody.data.file.id,
    );
    expect(userUploadBody.data.user.avatarUrl).toBe(
      userUploadBody.data.file.url,
    );

    // Uploaded user avatar is publicly readable via filename or DB file id
    const avatarRes = await request(app.getHttpServer())
      .get(userUploadBody.data.file.url)
      .expect(200);
    expect(avatarRes.headers['content-type']).toContain('image/png');
    expect(Buffer.compare(avatarRes.body as Buffer, pngBytes)).toBe(0);

    const avatarByIdRes = await request(app.getHttpServer())
      .get(`/api/v1/file/id/${userUploadBody.data.file.id}`)
      .expect(200);
    expect(avatarByIdRes.headers['content-type']).toContain('image/png');

    const metaRes = await request(app.getHttpServer())
      .get(`/api/v1/file/meta/${userUploadBody.data.file.id}`)
      .expect(200);
    expect(
      (metaRes.body as { data: { id: string; category: string } }).data,
    ).toEqual(
      expect.objectContaining({
        id: userUploadBody.data.file.id,
        category: FileCategory.USERS,
      }),
    );

    // Removing user avatar clears DB file reference & deletes file on disk
    const removedAvatarRes = await request(app.getHttpServer())
      .delete('/api/v1/file/user')
      .set('Authorization', `Bearer ${authUserToken}`)
      .expect(200);
    expect(
      (
        removedAvatarRes.body as {
          data: { avatarFileId: string | null; avatarUrl: string | null };
        }
      ).data,
    ).toEqual(
      expect.objectContaining({
        avatarFileId: null,
        avatarUrl: null,
      }),
    );
    await request(app.getHttpServer())
      .get(userUploadBody.data.file.url)
      .expect(404);

    // MEMBER uploads food image directly to an owned recipe & non-owner MEMBER is blocked (403)
    await request(app.getHttpServer())
      .post(`/api/v1/file/food/${recipeId}`)
      .set('Authorization', `Bearer ${secondMemberToken}`)
      .attach('image', jpgBytes, {
        filename: 'dish.jpg',
        contentType: 'image/jpeg',
      })
      .expect(403);

    const recipeUploadRes = await request(app.getHttpServer())
      .post(`/api/v1/file/food/${recipeId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .attach('image', jpgBytes, {
        filename: 'dish.jpg',
        contentType: 'image/jpeg',
      })
      .expect(200);

    const recipeUploadBody = recipeUploadRes.body as {
      data: {
        file: { id: string; url: string };
        recipeId: string;
        imageFileId: string;
        imageUrl: string;
      };
    };
    expect(recipeUploadBody.data.recipeId).toBe(recipeId);
    expect(recipeUploadBody.data.imageFileId).toBe(
      recipeUploadBody.data.file.id,
    );
    expect(recipeUploadBody.data.imageUrl).toMatch(
      /^\/api\/v1\/file\/foods\/.+\.jpg$/,
    );

    // Uploaded food image is publicly readable
    const foodGetRes = await request(app.getHttpServer())
      .get(recipeUploadBody.data.imageUrl)
      .expect(200);
    expect(foodGetRes.headers['content-type']).toContain('image/jpeg');

    // Standalone food upload returns file id & url, then recipe creation references imageFileId
    const standaloneFoodRes = await request(app.getHttpServer())
      .post('/api/v1/file/food')
      .set('Authorization', `Bearer ${memberToken}`)
      .attach('file', pngBytes, {
        filename: 'draft.png',
        contentType: 'image/png',
      })
      .expect(201);
    const standaloneBody = standaloneFoodRes.body as {
      data: { id: string; url: string };
    };
    expect(standaloneBody.data.url).toMatch(
      /^\/api\/v1\/file\/foods\/.+\.png$/,
    );

    const linkedRecipeRes = await request(app.getHttpServer())
      .post('/api/v1/member/recipes')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        title: 'Referenced File Dish',
        cookingTimeMinutes: 20,
        difficulty: 'EASY',
        imageFileId: standaloneBody.data.id,
        categoryId,
        ingredients: [{ name: 'Rice', quantity: 2, unit: 'cups' }],
        steps: [{ instruction: 'Steam nicely.' }],
      })
      .expect(201);
    expect(
      (
        linkedRecipeRes.body as {
          data: { imageFileId: string | null; imageUrl: string | null };
        }
      ).data,
    ).toEqual(
      expect.objectContaining({
        imageFileId: standaloneBody.data.id,
        imageUrl: standaloneBody.data.url,
      }),
    );

    // Raw imageUrl on recipe creation is rejected (recipes store imageFileId only)
    await request(app.getHttpServer())
      .post('/api/v1/member/recipes')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        title: 'Legacy URL Rejected',
        cookingTimeMinutes: 15,
        difficulty: 'EASY',
        imageUrl: 'https://example.com/food.jpg',
        categoryId,
        ingredients: [{ name: 'Salt', quantity: 1, unit: 'tsp' }],
        steps: [{ instruction: 'Mix.' }],
      })
      .expect(400);

    // Owner deletes recipe food image & file returns 404 afterwards
    await request(app.getHttpServer())
      .delete(`/api/v1/file/food/${recipeId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(recipeUploadBody.data.imageUrl)
      .expect(404);
  });
});
