import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ReviewModel } from '../resources/database/models/review.model';
import { UserModel } from '../resources/database/models/user.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class ReviewsRepository extends BaseRepository<ReviewModel> {
  constructor(
    @InjectModel(ReviewModel) reviewModel: typeof ReviewModel,
    sequelize: Sequelize,
  ) {
    super(reviewModel, sequelize);
  }

  findByRecipeId(recipeId: string): Promise<ReviewModel[]> {
    return this.findAll({
      where: { recipeId },
      include: [
        {
          model: UserModel,
          attributes: ['id', 'name', 'role', 'avatarUrl', 'avatarFileId'],
        },
      ],
      order: [['createdAt', 'ASC']],
    });
  }

  findByIdWithUser(id: string): Promise<ReviewModel | null> {
    return this.findOne({
      where: { id },
      include: [
        {
          model: UserModel,
          attributes: ['id', 'name', 'role', 'avatarUrl', 'avatarFileId'],
        },
      ],
    });
  }

  findByUserAndRecipe(
    userId: string,
    recipeId: string,
  ): Promise<ReviewModel | null> {
    return this.findOne({ where: { userId, recipeId } });
  }
}
