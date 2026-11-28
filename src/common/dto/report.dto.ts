import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ReportStatus } from '../enums/domain.enums';

export enum ModerationAction {
  HIDE_RECIPE = 'HIDE_RECIPE',
  DISMISS = 'DISMISS',
}

export class CreateReportDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  violationCategory?: string;

  @IsString()
  @IsNotEmpty({ message: 'Report reason is required' })
  @MaxLength(1500)
  reason: string;
}

export class ModerateReportDto {
  @IsEnum(ModerationAction, {
    message: 'action must be HIDE_RECIPE or DISMISS',
  })
  action: ModerationAction;
}

export class QueryReportsDto {
  @IsOptional()
  @IsEnum(ReportStatus, {
    message: 'status must be PENDING, RESOLVED, or DISMISSED',
  })
  status?: ReportStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}
