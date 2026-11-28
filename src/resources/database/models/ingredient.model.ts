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
  tableName: 'ingredients',
  timestamps: false,
  underscored: true,
})
export class IngredientModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(false)
  @Column(DataType.STRING(150))
  declare name: string;

  @AllowNull(false)
  @Column(DataType.FLOAT)
  declare quantity: number;

  @AllowNull(false)
  @Column(DataType.STRING(50))
  declare unit: string;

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
