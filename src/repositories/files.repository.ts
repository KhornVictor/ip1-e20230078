import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import type { FileCategory } from '../common/enums/domain.enums';
import { FileModel } from '../resources/database/models/file.model';
import { BaseRepository } from './base.repository';

@Injectable()
export class FilesRepository extends BaseRepository<FileModel> {
  constructor(
    @InjectModel(FileModel) fileModel: typeof FileModel,
    sequelize: Sequelize,
  ) {
    super(fileModel, sequelize);
  }

  findByFilename(filename: string): Promise<FileModel | null> {
    return this.findOne({ where: { filename } });
  }

  findByCategoryAndFilename(
    category: FileCategory,
    filename: string,
  ): Promise<FileModel | null> {
    return this.findOne({ where: { category, filename } });
  }

  findByUrl(url: string): Promise<FileModel | null> {
    return this.findOne({ where: { url } });
  }
}
