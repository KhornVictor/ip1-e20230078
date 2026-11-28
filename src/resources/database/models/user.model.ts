import {
  Column,
  DataType,
  Default,
  HasMany,
  Model,
  PrimaryKey,
  Table,
  Unique,
  AllowNull,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { UserRole } from '../../../common/enums/domain.enums';
import { RecipeModel } from './recipe.model';
import { ReviewModel } from './review.model';
import { FavoriteModel } from './favorite.model';
import { FollowModel } from './follow.model';
import { RecipeReportModel } from './recipe-report.model';
import { RefreshTokenModel } from './refresh-token.model';

@Table({
  tableName: 'users',
  timestamps: true,
  underscored: true,
})
export class UserModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Unique
  @AllowNull(false)
  @Column(DataType.STRING(255))
  declare email: string;

  @AllowNull(false)
  @Column(DataType.STRING(120))
  declare name: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255), field: 'password_hash' })
  declare passwordHash: string;

  @AllowNull(false)
  @Default(UserRole.USER)
  @Column(DataType.ENUM(...Object.values(UserRole)))
  declare role: UserRole;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  declare updatedAt: Date;

  @HasMany(() => RecipeModel, 'authorId')
  declare recipes?: RecipeModel[];

  @HasMany(() => ReviewModel, 'userId')
  declare reviews?: ReviewModel[];

  @HasMany(() => FavoriteModel, 'userId')
  declare favorites?: FavoriteModel[];

  @HasMany(() => FollowModel, 'followerId')
  declare following?: FollowModel[];

  @HasMany(() => FollowModel, 'followingId')
  declare followers?: FollowModel[];

  @HasMany(() => RecipeReportModel, 'reporterId')
  declare reports?: RecipeReportModel[];

  @HasMany(() => RefreshTokenModel, {
    foreignKey: 'userId',
    onDelete: 'CASCADE',
  })
  declare refreshTokens?: RefreshTokenModel[];
}
