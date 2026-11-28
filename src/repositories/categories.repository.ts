import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { CategoryModel } from '../resources/database/models/category.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class CategoriesRepository extends BaseRepository<CategoryModel> {
  constructor(
    @InjectModel(CategoryModel) categoryModel: typeof CategoryModel,
    sequelize: Sequelize,
  ) {
    super(categoryModel, sequelize);
  }

  findAllOrdered(): Promise<CategoryModel[]> {
    return this.findAll({ order: [['name', 'ASC']] });
  }

  findByNameInsensitive(name: string): Promise<CategoryModel | null> {
    return this.findOne({ where: { name: { [Op.iLike]: name } } });
  }
}
