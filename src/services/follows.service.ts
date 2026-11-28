import { BadRequestException, Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/interfaces/auth-request.interface';
import { FollowsRepository } from '../repositories/follows.repository';
import { UsersRepository } from '../repositories/users.repository';
import { SharedDataService } from './shared-data.service';

@Injectable()
export class FollowsService {
  constructor(
    private readonly followsRepository: FollowsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly sharedDataService: SharedDataService,
  ) {}

  async toggleFollow(targetUserId: string, actor: AuthenticatedUser) {
    if (targetUserId === actor.id) {
      throw new BadRequestException('You cannot follow yourself');
    }

    this.sharedDataService.ensureExists(
      await this.usersRepository.findById(targetUserId),
      'User',
      targetUserId,
    );

    const existing = await this.followsRepository.findPair(
      actor.id,
      targetUserId,
    );

    let following: boolean;
    if (existing) {
      await this.followsRepository.deleteWhere({
        followerId: actor.id,
        followingId: targetUserId,
      });
      following = false;
    } else {
      await this.followsRepository.create({
        followerId: actor.id,
        followingId: targetUserId,
      });
      following = true;
    }

    const followerCount =
      await this.followsRepository.countFollowers(targetUserId);

    return {
      followingId: targetUserId,
      following,
      followerCount,
    };
  }

  async listFollowers(userId: string) {
    this.sharedDataService.ensureExists(
      await this.usersRepository.findById(userId),
      'User',
      userId,
    );
    const rows = await this.followsRepository.findFollowers(userId);
    return rows
      .filter((row) => Boolean(row.follower))
      .map((row) => ({
        ...this.sharedDataService.sanitizeUserSummary(row.follower!),
        followedAt: row.createdAt,
      }));
  }

  async listFollowing(userId: string) {
    this.sharedDataService.ensureExists(
      await this.usersRepository.findById(userId),
      'User',
      userId,
    );
    const rows = await this.followsRepository.findFollowing(userId);
    return rows
      .filter((row) => Boolean(row.following))
      .map((row) => ({
        ...this.sharedDataService.sanitizeUserSummary(row.following!),
        followedAt: row.createdAt,
      }));
  }
}
