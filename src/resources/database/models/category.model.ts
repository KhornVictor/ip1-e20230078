import {
  AllowNull,
  Column,
  DataType,
  Default,
  HasMany,
  Model,
  PrimaryKey,
  Table,
  Unique,
} from 'sequelize-typescript';
import { RecipeModel } from './recipe.model';

@Table({
  tableName: 'categories',
  timestamps: false,
  underscored: true,
})
export class CategoryModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Unique
  @AllowNull(false)
  @Column(DataType.STRING(100))
  declare name: string;

  @AllowNull(true)
  @Column(DataType.TEXT)
  declare description: string | null;

  @HasMany(() => RecipeModel, 'categoryId')
  declare recipes?: RecipeModel[];
}
