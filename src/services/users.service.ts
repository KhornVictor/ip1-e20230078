import { Injectable } from '@nestjs/common';
import type {
  QueryUsersDto,
  UpdateProfileDto,
  UpdateUserRoleDto,
} from '../common/dto/user.dto';
import { toPaginatedEnvelope } from '../common/helper/response-structure.helper';
import type { ControllerResponseEnvelope } from '../common/interfaces/api-response.interface';
import { UsersRepository } from '../repositories/users.repository';
import {
  SharedDataService,
  type SanitizedUser,
  type SanitizedUserSummary,
} from './shared-data.service';

export interface PublicUserProfile extends SanitizedUserSummary {
  createdAt: Date;
  stats: {
    recipeCount: number;
    followerCount: number;
    followingCount: number;
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly sharedDataService: SharedDataService,
  ) {}

  async findAll(
    query: QueryUsersDto,
  ): Promise<ControllerResponseEnvelope<SanitizedUser[]>> {
    const { page, limit, offset } = this.sharedDataService.normalizePagination(
      query.page ?? 1,
      query.limit ?? 20,
    );
    const cleanedSearch = this.sharedDataService.cleanOptionalText(query.q);
    const { rows, count } = await this.usersRepository.findPaginated(
      offset,
      limit,
      cleanedSearch ?? undefined,
    );

    const sanitized = rows.map((user) =>
      this.sharedDataService.sanitizeUser(user),
    );
    const meta = this.sharedDataService.buildPaginationMeta(count, page, limit);
    return toPaginatedEnvelope(sanitized, meta);
  }

  async findPublicProfile(id: string): Promise<PublicUserProfile> {
    const user = this.sharedDataService.ensureExists(
      await this.usersRepository.findById(id),
      'User',
      id,
    );

    const stats = await this.usersRepository.getProfileStats(user.id);
    return {
      ...this.sharedDataService.sanitizeUserSummary(user),
      createdAt: user.createdAt,
      stats,
    };
  }

  async findSanitizedById(id: string): Promise<SanitizedUser> {
    const user = this.sharedDataService.ensureExists(
      await this.usersRepository.findById(id),
      'User',
      id,
    );
    return this.sharedDataService.sanitizeUser(user);
  }

  async updateProfile(
    id: string,
    dto: UpdateProfileDto,
  ): Promise<SanitizedUser> {
    const user = this.sharedDataService.ensureExists(
      await this.usersRepository.findById(id),
      'User',
      id,
    );
    const cleanedName = this.sharedDataService.cleanText(dto.name);
    const updated = await this.usersRepository.updateInstance(user, {
      name: cleanedName,
    });
    return this.sharedDataService.sanitizeUser(updated);
  }

  async updateRole(id: string, dto: UpdateUserRoleDto): Promise<SanitizedUser> {
    const user = this.sharedDataService.ensureExists(
      await this.usersRepository.findById(id),
      'User',
      id,
    );
    const updated = await this.usersRepository.updateInstance(user, {
      role: dto.role,
    });
    return this.sharedDataService.sanitizeUser(updated);
  }
}
