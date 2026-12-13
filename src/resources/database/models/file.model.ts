import {
  AllowNull,
  Column,
  CreatedAt,
  DataType,
  Default,
  Model,
  PrimaryKey,
  Table,
  Unique,
  UpdatedAt,
} from 'sequelize-typescript';
import { FileCategory } from '../../../common/enums/domain.enums';

@Table({
  tableName: 'files',
  timestamps: true,
  underscored: true,
})
export class FileModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @AllowNull(false)
  @Column(DataType.ENUM(...Object.values(FileCategory)))
  declare category: FileCategory;

  @Unique
  @AllowNull(false)
  @Column(DataType.STRING(255))
  declare filename: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(255), field: 'original_name' })
  declare originalName: string;

  @AllowNull(false)
  @Column(DataType.STRING(100))
  declare mimetype: string;

  @AllowNull(false)
  @Column(DataType.INTEGER)
  declare size: number;

  @AllowNull(false)
  @Column({ type: DataType.STRING(500), field: 'storage_path' })
  declare storagePath: string;

  @AllowNull(false)
  @Column(DataType.STRING(500))
  declare url: string;

  @AllowNull(true)
  @Column({ type: DataType.UUID, field: 'uploaded_by_id' })
  declare uploadedById: string | null;

  @CreatedAt
  @Column({ type: DataType.DATE, field: 'created_at' })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ type: DataType.DATE, field: 'updated_at' })
  declare updatedAt: Date;
}
