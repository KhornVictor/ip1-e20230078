import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import type {
  QueryUsersDto,
  UpdateProfileDto,
  UpdateUserRoleDto,
} from '../common/dto/user.dto';
import { FileCategory } from '../common/enums/domain.enums';
import { toPaginatedEnvelope } from '../common/helper/response-structure.helper';
import type { ControllerResponseEnvelope } from '../common/interfaces/api-response.interface';
import { FilesRepository } from '../repositories/files.repository';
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
    @Optional() private readonly filesRepository?: FilesRepository,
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
    const patch: {
      name: string;
      avatarUrl?: string | null;
      avatarFileId?: string | null;
    } = {
      name: cleanedName,
    };

    if (dto.avatarFileId !== undefined) {
      if (dto.avatarFileId === null) {
        patch.avatarFileId = null;
        if (dto.avatarUrl === undefined) {
          patch.avatarUrl = null;
        }
      } else {
        if (!this.filesRepository) {
          throw new BadRequestException('File repository is unavailable');
        }
        const file = this.sharedDataService.ensureExists(
          await this.filesRepository.findById(dto.avatarFileId),
          'File',
          dto.avatarFileId,
        );
        if (file.category !== FileCategory.USERS) {
          throw new BadRequestException(
            'avatarFileId must reference a user avatar file',
          );
        }
        if (file.uploadedById && file.uploadedById !== id) {
          throw new ForbiddenException(
            'You can only link avatar images you uploaded',
          );
        }
        patch.avatarFileId = file.id;
        patch.avatarUrl = file.url;
      }
    }

    if (dto.avatarUrl !== undefined && dto.avatarFileId === undefined) {
      const cleanedUrl = this.sharedDataService.cleanOptionalText(
        dto.avatarUrl,
      );
      patch.avatarUrl = cleanedUrl;
      if (cleanedUrl === null) {
        patch.avatarFileId = null;
      } else if (this.filesRepository) {
        const matchedFile = await this.filesRepository.findByUrl(cleanedUrl);
        if (
          matchedFile &&
          matchedFile.category === FileCategory.USERS &&
          (!matchedFile.uploadedById || matchedFile.uploadedById === id)
        ) {
          patch.avatarFileId = matchedFile.id;
        } else {
          patch.avatarFileId = null;
        }
      } else {
        patch.avatarFileId = null;
      }
    }

    const updated = await this.usersRepository.updateInstance(user, patch);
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
