import {
  AllowNull,
  BelongsToMany,
  Column,
  DataType,
  Default,
  Model,
  PrimaryKey,
  Table,
  Unique,
} from 'sequelize-typescript';
import { RecipeModel } from './recipe.model';
import { RecipeTagModel } from './recipe-tag.model';

@Table({
  tableName: 'tags',
  timestamps: false,
  underscored: true,
})
export class TagModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Unique
  @AllowNull(false)
  @Column(DataType.STRING(80))
  declare name: string;

  @BelongsToMany(() => RecipeModel, () => RecipeTagModel)
  declare recipes?: RecipeModel[];
}
