import {
  AllowNull,
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  HasMany,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { UserModel } from './user.model';
import { RecipeModel } from './recipe.model';

@Table({
  tableName: 'reviews',
  timestamps: true,
  underscored: true,
  indexes: [
    {
      fields: ['recipe_id', 'created_at'],
      name: 'reviews_recipe_created_idx',
    },
    {
      fields: ['parent_id'],
      name: 'reviews_parent_id_idx',
    },
  ],
})
export class ReviewModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(true)
  @Column(DataType.INTEGER)
  declare rating: number | null;

  @AllowNull(true)
  @Column(DataType.TEXT)
  declare comment: string | null;

  @ForeignKey(() => UserModel)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'user_id', onDelete: 'CASCADE' })
  declare userId: string;

  @ForeignKey(() => RecipeModel)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'recipe_id', onDelete: 'CASCADE' })
  declare recipeId: string;

  @ForeignKey(() => ReviewModel)
  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'parent_id', onDelete: 'CASCADE' })
  declare parentId: string | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  declare updatedAt: Date;

  @BelongsTo(() => UserModel, { foreignKey: 'userId', onDelete: 'CASCADE' })
  declare user?: UserModel;

  @BelongsTo(() => RecipeModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare recipe?: RecipeModel;

  @BelongsTo(() => ReviewModel, {
    foreignKey: 'parentId',
    as: 'parent',
    onDelete: 'CASCADE',
  })
  declare parent?: ReviewModel | null;

  @HasMany(() => ReviewModel, {
    foreignKey: 'parentId',
    as: 'replies',
    onDelete: 'CASCADE',
  })
  declare replies?: ReviewModel[];
}
