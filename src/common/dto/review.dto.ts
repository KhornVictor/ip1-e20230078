import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateReviewDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === null || value === undefined || value === ''
      ? null
      : Number(value),
  )
  @IsInt({ message: 'rating must be an integer between 1 and 5' })
  @Min(1, { message: 'rating must be at least 1' })
  @Max(5, { message: 'rating cannot exceed 5' })
  rating?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  comment?: string | null;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === '' || value === undefined ? null : value,
  )
  @IsUUID('4', { message: 'parentId must be a valid UUID' })
  parentId?: string | null;
}

export class UpsertReviewDto extends CreateReviewDto {}
