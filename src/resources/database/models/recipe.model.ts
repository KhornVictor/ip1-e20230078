import {
  AllowNull,
  BelongsTo,
  BelongsToMany,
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
import { Difficulty, RecipeStatus } from '../../../common/enums/domain.enums';
import { CategoryModel } from './category.model';
import { FileModel } from './file.model';
import { UserModel } from './user.model';
import { IngredientModel } from './ingredient.model';
import { RecipeStepModel } from './recipe-step.model';
import { TagModel } from './tag.model';
import { RecipeTagModel } from './recipe-tag.model';
import { ReviewModel } from './review.model';
import { FavoriteModel } from './favorite.model';
import { RecipeReportModel } from './recipe-report.model';

@Table({
  tableName: 'recipes',
  timestamps: true,
  underscored: true,
})
export class RecipeModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(false)
  @Column(DataType.STRING(200))
  declare title: string;

  @AllowNull(true)
  @Column(DataType.TEXT)
  declare description: string | null;

  @AllowNull(false)
  @Column({ type: DataType.INTEGER, field: 'cooking_time_minutes' })
  declare cookingTimeMinutes: number;

  @AllowNull(false)
  @Column(DataType.ENUM(...Object.values(Difficulty)))
  declare difficulty: Difficulty;

  @ForeignKey(() => FileModel)
  @AllowNull(true)
  @Column({
    type: DataType.UUID,
    field: 'image_file_id',
    onDelete: 'SET NULL',
  })
  declare imageFileId: string | null;

  @BelongsTo(() => FileModel, {
    foreignKey: 'imageFileId',
    onDelete: 'SET NULL',
  })
  declare imageFile?: FileModel;

  @AllowNull(false)
  @Default(RecipeStatus.PUBLISHED)
  @Column(DataType.ENUM(...Object.values(RecipeStatus)))
  declare status: RecipeStatus;

  @ForeignKey(() => CategoryModel)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'category_id' })
  declare categoryId: string;

  @ForeignKey(() => UserModel)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'author_id' })
  declare authorId: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  declare updatedAt: Date;

  @BelongsTo(() => CategoryModel, 'categoryId')
  declare category?: CategoryModel;

  @BelongsTo(() => UserModel, 'authorId')
  declare author?: UserModel;

  @HasMany(() => IngredientModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare ingredients?: IngredientModel[];

  @HasMany(() => RecipeStepModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare steps?: RecipeStepModel[];

  @BelongsToMany(() => TagModel, () => RecipeTagModel)
  declare tags?: TagModel[];

  @HasMany(() => ReviewModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare reviews?: ReviewModel[];

  @HasMany(() => FavoriteModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare favorites?: FavoriteModel[];

  @HasMany(() => RecipeReportModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare reports?: RecipeReportModel[];
}
