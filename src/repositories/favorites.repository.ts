import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { CategoryModel } from '../resources/database/models/category.model';
import { FavoriteModel } from '../resources/database/models/favorite.model';
import { FileModel } from '../resources/database/models/file.model';
import { RecipeModel } from '../resources/database/models/recipe.model';
import { UserModel } from '../resources/database/models/user.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class FavoritesRepository extends BaseRepository<FavoriteModel> {
  constructor(
    @InjectModel(FavoriteModel) favoriteModel: typeof FavoriteModel,
    sequelize: Sequelize,
  ) {
    super(favoriteModel, sequelize);
  }

  findUserFavorites(userId: string): Promise<FavoriteModel[]> {
    return this.findAll({
      where: { userId },
      include: [
        {
          model: RecipeModel,
          include: [
            {
              model: UserModel,
              attributes: ['id', 'name', 'role', 'avatarUrl', 'avatarFileId'],
            },
            { model: FileModel, attributes: ['id', 'url', 'mimetype', 'size'] },
            { model: CategoryModel, attributes: ['id', 'name'] },
          ],
        },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  findOneByUserAndRecipe(
    userId: string,
    recipeId: string,
  ): Promise<FavoriteModel | null> {
    return this.findOne({ where: { userId, recipeId } });
  }

  countByRecipe(recipeId: string): Promise<number> {
    return this.count({ where: { recipeId } });
  }
}
