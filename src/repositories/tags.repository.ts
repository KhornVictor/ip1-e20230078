import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { TagModel } from '../resources/database/models/tag.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class TagsRepository extends BaseRepository<TagModel> {
  constructor(
    @InjectModel(TagModel) tagModel: typeof TagModel,
    sequelize: Sequelize,
  ) {
    super(tagModel, sequelize);
  }

  findAllOrdered(): Promise<TagModel[]> {
    return this.findAll({ order: [['name', 'ASC']] });
  }

  findByNameInsensitive(name: string): Promise<TagModel | null> {
    return this.findOne({ where: { name: { [Op.iLike]: name } } });
  }

  findByIds(ids: string[]): Promise<TagModel[]> {
    return this.findAll({ where: { id: { [Op.in]: ids } } });
  }
}
