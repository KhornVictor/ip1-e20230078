import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import type { Transaction, WhereOptions } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { RecipeStatus, ReportStatus } from '../common/enums/domain.enums';
import { RecipeReportModel } from '../resources/database/models/recipe-report.model';
import { RecipeModel } from '../resources/database/models/recipe.model';
import { UserModel } from '../resources/database/models/user.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class ReportsRepository extends BaseRepository<RecipeReportModel> {
  constructor(
    @InjectModel(RecipeReportModel) reportModel: typeof RecipeReportModel,
    @InjectModel(RecipeModel) private readonly recipeModel: typeof RecipeModel,
    sequelize: Sequelize,
  ) {
    super(reportModel, sequelize);
  }

  findModerationQueue(
    offset: number,
    limit: number,
    status?: ReportStatus,
  ): Promise<{ rows: RecipeReportModel[]; count: number }> {
    const where: WhereOptions = status ? { status } : {};

    return this.findAndCountAll({
      where,
      include: [
        {
          model: RecipeModel,
          attributes: ['id', 'title', 'status', 'authorId'],
        },
        {
          model: UserModel,
          attributes: [
            'id',
            'name',
            'email',
            'role',
            'avatarUrl',
            'avatarFileId',
          ],
        },
      ],
      order: [['createdAt', 'DESC']],
      offset,
      limit,
    });
  }

  findDetailById(id: string): Promise<RecipeReportModel | null> {
    return this.findById(id, {
      include: [
        {
          model: RecipeModel,
          attributes: ['id', 'title', 'status', 'authorId'],
        },
        {
          model: UserModel,
          attributes: [
            'id',
            'name',
            'email',
            'role',
            'avatarUrl',
            'avatarFileId',
          ],
        },
      ],
    });
  }

  resolveAndHideRecipe(
    report: RecipeReportModel,
    recipeId: string,
  ): Promise<RecipeReportModel> {
    return this.withTransaction(async (transaction: Transaction) => {
      await this.recipeModel.update(
        { status: RecipeStatus.HIDDEN },
        { where: { id: recipeId }, transaction },
      );
      return this.updateInstance(
        report,
        { status: ReportStatus.RESOLVED },
        transaction,
      );
    });
  }
}
