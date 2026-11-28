import {
  Column,
  DataType,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
} from 'sequelize-typescript';
import { RecipeModel } from './recipe.model';
import { TagModel } from './tag.model';

@Table({
  tableName: 'recipe_tags',
  timestamps: false,
  underscored: true,
})
export class RecipeTagModel extends Model {
  @PrimaryKey
  @ForeignKey(() => RecipeModel)
  @Column({ type: DataType.UUID, field: 'recipe_id', onDelete: 'CASCADE' })
  declare recipeId: string;

  @PrimaryKey
  @ForeignKey(() => TagModel)
  @Column({ type: DataType.UUID, field: 'tag_id', onDelete: 'CASCADE' })
  declare tagId: string;
}
