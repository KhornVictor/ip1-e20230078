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

@Table({
  tableName: 'follows',
  timestamps: true,
  updatedAt: false,
  underscored: true,
})
export class FollowModel extends Model {
  @PrimaryKey
  @ForeignKey(() => UserModel)
  @Column({ type: DataType.UUID, field: 'follower_id', onDelete: 'CASCADE' })
  declare followerId: string;

  @PrimaryKey
  @ForeignKey(() => UserModel)
  @Column({ type: DataType.UUID, field: 'following_id', onDelete: 'CASCADE' })
  declare followingId: string;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  declare createdAt: Date;

  @BelongsTo(() => UserModel, {
    foreignKey: 'followerId',
    as: 'follower',
    onDelete: 'CASCADE',
  })
  declare follower?: UserModel;

  @BelongsTo(() => UserModel, {
    foreignKey: 'followingId',
    as: 'following',
    onDelete: 'CASCADE',
  })
  declare following?: UserModel;
}
