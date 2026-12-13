import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { FollowModel } from '../resources/database/models/follow.model';
import { UserModel } from '../resources/database/models/user.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class FollowsRepository extends BaseRepository<FollowModel> {
  constructor(
    @InjectModel(FollowModel) followModel: typeof FollowModel,
    sequelize: Sequelize,
  ) {
    super(followModel, sequelize);
  }

  findPair(
    followerId: string,
    followingId: string,
  ): Promise<FollowModel | null> {
    return this.findOne({ where: { followerId, followingId } });
  }

  countFollowers(userId: string): Promise<number> {
    return this.count({ where: { followingId: userId } });
  }

  findFollowers(userId: string): Promise<FollowModel[]> {
    return this.findAll({
      where: { followingId: userId },
      include: [
        {
          model: UserModel,
          as: 'follower',
          attributes: ['id', 'name', 'role', 'avatarUrl', 'avatarFileId'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  findFollowing(userId: string): Promise<FollowModel[]> {
    return this.findAll({
      where: { followerId: userId },
      include: [
        {
          model: UserModel,
          as: 'following',
          attributes: ['id', 'name', 'role', 'avatarUrl', 'avatarFileId'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });
  }
}
