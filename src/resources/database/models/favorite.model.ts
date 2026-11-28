import {
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
} from 'sequelize-typescript';
import { UserModel } from './user.model';
import { RecipeModel } from './recipe.model';

@Table({
  tableName: 'favorites',
  timestamps: true,
  updatedAt: false,
  underscored: true,
})
export class FavoriteModel extends Model {
  @PrimaryKey
  @ForeignKey(() => UserModel)
  @Column({ type: DataType.UUID, field: 'user_id', onDelete: 'CASCADE' })
  declare userId: string;

  @PrimaryKey
  @ForeignKey(() => RecipeModel)
  @Column({ type: DataType.UUID, field: 'recipe_id', onDelete: 'CASCADE' })
  declare recipeId: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  declare createdAt: Date;

  @BelongsTo(() => UserModel, { foreignKey: 'userId', onDelete: 'CASCADE' })
  declare user?: UserModel;

  @BelongsTo(() => RecipeModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare recipe?: RecipeModel;
}
