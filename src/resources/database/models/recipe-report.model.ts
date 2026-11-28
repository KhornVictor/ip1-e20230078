import {
  AllowNull,
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { ReportStatus } from '../../../common/enums/domain.enums';
import { RecipeModel } from './recipe.model';
import { UserModel } from './user.model';

@Table({
  tableName: 'recipe_reports',
  timestamps: true,
  underscored: true,
})
export class RecipeReportModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(false)
  @Column(DataType.TEXT)
  declare reason: string;

  @AllowNull(false)
  @Default(ReportStatus.PENDING)
  @Column(DataType.ENUM(...Object.values(ReportStatus)))
  declare status: ReportStatus;

  @ForeignKey(() => RecipeModel)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'recipe_id', onDelete: 'CASCADE' })
  declare recipeId: string;

  @ForeignKey(() => UserModel)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'reporter_id', onDelete: 'CASCADE' })
  declare reporterId: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  declare updatedAt: Date;

  @BelongsTo(() => RecipeModel, {
    foreignKey: 'recipeId',
    onDelete: 'CASCADE',
  })
  declare recipe?: RecipeModel;

  @BelongsTo(() => UserModel, {
    foreignKey: 'reporterId',
    onDelete: 'CASCADE',
  })
  declare reporter?: UserModel;
}
