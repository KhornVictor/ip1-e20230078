import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RecipeStatus, UserRole } from '../common/enums/domain.enums';
import type { PaginationMeta } from '../common/interfaces/api-response.interface';
import type { AuthenticatedUser } from '../common/interfaces/auth-request.interface';

export interface SanitizedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarFileId: string | null;
  avatarUrl: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface SanitizedUserSummary {
  id: string;
  name: string;
  role: UserRole;
  avatarFileId: string | null;
  avatarUrl: string | null;
}

export interface NormalizedPagination {
  page: number;
  limit: number;
  offset: number;
}

/**
 * Flowchart Stage 8: Shared Service (Clean Data).
 * Centralizes input cleaning, response sanitization (stripping passwordHash),
 * existence/uniqueness/visibility guards, pagination math, and ownership checks.
 */
@Injectable()
export class SharedDataService {
  cleanText(value: string): string {
    return value.trim().replace(/\s+/g, ' ');
  }

  cleanOptionalText(value?: string | null): string | null {
    if (value === undefined || value === null) {
      return null;
    }
    const cleaned = value.trim();
    return cleaned.length > 0 ? cleaned : null;
  }

  cleanEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  sanitizeUser(user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    avatarFileId?: string | null;
    avatarUrl?: string | null;
    avatarFile?: { url?: string | null } | null;
    createdAt: Date | string;
    updatedAt: Date | string;
  }): SanitizedUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatarFileId: user.avatarFileId ?? null,
      avatarUrl: user.avatarFile?.url ?? user.avatarUrl ?? null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  sanitizeUserSummary(user: {
    id: string;
    name: string;
    role: UserRole;
    avatarFileId?: string | null;
    avatarUrl?: string | null;
    avatarFile?: { url?: string | null } | null;
  }): SanitizedUserSummary {
    return {
      id: user.id,
      name: user.name,
      role: user.role,
      avatarFileId: user.avatarFileId ?? null,
      avatarUrl: user.avatarFile?.url ?? user.avatarUrl ?? null,
    };
  }

  ensureExists<T>(record: T | null | undefined, label: string, id: string): T {
    if (!record) {
      throw new NotFoundException(`${label} with ID "${id}" not found`);
    }
    return record;
  }

  ensureUnique(existing: unknown, label: string, value: string): void {
    if (existing) {
      throw new ConflictException(`${label} "${value}" already exists`);
    }
  }

  ensureRecipeVisible<T extends { status: RecipeStatus; authorId: string }>(
    recipe: T | null | undefined,
    id: string,
    viewer?: AuthenticatedUser,
  ): T {
    const found = this.ensureExists(recipe, 'Recipe', id);
    const isAdmin = viewer?.role === UserRole.ADMIN;
    const isAuthor = viewer?.id === found.authorId;
    if (found.status === RecipeStatus.HIDDEN && !isAdmin && !isAuthor) {
      throw new NotFoundException(`Recipe with ID "${id}" not found`);
    }
    return found;
  }

  normalizePagination(page = 1, limit = 9): NormalizedPagination {
    if (!Number.isInteger(page) || page < 1) {
      throw new BadRequestException('page must be an integer >= 1');
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException(
        'limit must be an integer between 1 and 50',
      );
    }

    return {
      page,
      limit,
      offset: (page - 1) * limit,
    };
  }

  buildPaginationMeta(
    totalItems: number,
    page: number,
    limit: number,
  ): PaginationMeta {
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    return {
      totalItems,
      page,
      limit,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages,
    };
  }

  ensureOwnerOrAdmin(
    ownerId: string,
    actor: AuthenticatedUser,
    message = 'You do not have permission to modify this resource',
  ): void {
    if (actor.role === UserRole.ADMIN) {
      return;
    }
    if (ownerId !== actor.id) {
      throw new ForbiddenException(message);
    }
  }
}
