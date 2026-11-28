import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, type WhereOptions } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { RecipeStatus } from '../common/enums/domain.enums';
import { FollowModel } from '../resources/database/models/follow.model';
import { RecipeModel } from '../resources/database/models/recipe.model';
import { UserModel } from '../resources/database/models/user.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class UsersRepository extends BaseRepository<UserModel> {
  constructor(
    @InjectModel(UserModel) userModel: typeof UserModel,
    @InjectModel(RecipeModel) private readonly recipeModel: typeof RecipeModel,
    @InjectModel(FollowModel) private readonly followModel: typeof FollowModel,
    sequelize: Sequelize,
  ) {
    super(userModel, sequelize);
  }

  findByEmail(email: string): Promise<UserModel | null> {
    return this.findOne({ where: { email } });
  }

  findPaginated(
    offset: number,
    limit: number,
    search?: string,
  ): Promise<{ rows: UserModel[]; count: number }> {
    const where: WhereOptions = search
      ? {
          [Op.or]: [
            { name: { [Op.iLike]: `%${search}%` } },
            { email: { [Op.iLike]: `%${search}%` } },
          ],
        }
      : {};

    return this.findAndCountAll({
      where,
      offset,
      limit,
      order: [['createdAt', 'DESC']],
    });
  }

  async getProfileStats(userId: string): Promise<{
    recipeCount: number;
    followerCount: number;
    followingCount: number;
  }> {
    const [recipeCount, followerCount, followingCount] = await Promise.all([
      this.recipeModel.count({
        where: { authorId: userId, status: RecipeStatus.PUBLISHED },
      }),
      this.followModel.count({ where: { followingId: userId } }),
      this.followModel.count({ where: { followerId: userId } }),
    ]);

    return { recipeCount, followerCount, followingCount };
  }
}
