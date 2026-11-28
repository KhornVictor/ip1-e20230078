import {
  AllowNull,
  BelongsTo,
  Column,
  DataType,
  Default,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
} from 'sequelize-typescript';
import { RecipeModel } from './recipe.model';

@Table({
  tableName: 'recipe_steps',
  timestamps: false,
  underscored: true,
})
export class RecipeStepModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(false)
  @Column({ type: DataType.INTEGER, field: 'step_number' })
  declare stepNumber: number;

  @AllowNull(false)
  @Column(DataType.TEXT)
  declare instruction: string;

  @ForeignKey(() => RecipeModel)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'recipe_id', onDelete: 'CASCADE' })
  declare recipeId: string;

  @BelongsTo(() => RecipeModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare recipe?: RecipeModel;
}
