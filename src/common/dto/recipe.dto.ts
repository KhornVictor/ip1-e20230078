import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Difficulty, RecipeStatus } from '../enums/domain.enums';

export type RecipeSortOption = 'latest' | 'rating' | 'saves' | 'time';

export class CreateIngredientDto {
  @IsString()
  @IsNotEmpty({ message: 'Ingredient name is required' })
  @MaxLength(150)
  name: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'Ingredient quantity must be a number' })
  @IsPositive({ message: 'Ingredient quantity must be greater than 0' })
  quantity: number;

  @IsString()
  @IsNotEmpty({ message: 'Ingredient unit is required' })
  @MaxLength(50)
  unit: string;
}

export class CreateRecipeStepDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  stepNumber?: number;

  @IsString()
  @IsNotEmpty({ message: 'Step instruction is required' })
  @MaxLength(2000)
  instruction: string;
}

export class CreateRecipeDto {
  @IsString()
  @IsNotEmpty({ message: 'Recipe title is required' })
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @Type(() => Number)
  @IsInt({ message: 'Cooking time must be an integer in minutes' })
  @Min(1)
  @Max(1440)
  cookingTimeMinutes: number;

  @IsEnum(Difficulty, { message: 'difficulty must be EASY, MEDIUM, or HARD' })
  difficulty: Difficulty;

  @IsOptional()
  @IsUUID('all', { message: 'imageFileId must be a valid UUID' })
  imageFileId?: string | null;

  @IsUUID('all', { message: 'categoryId must be a valid UUID' })
  categoryId: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'At least one ingredient is required' })
  @ValidateNested({ each: true })
  @Type(() => CreateIngredientDto)
  ingredients: CreateIngredientDto[];

  @IsArray()
  @ArrayMinSize(1, { message: 'At least one preparation step is required' })
  @ValidateNested({ each: true })
  @Type(() => CreateRecipeStepDto)
  steps: CreateRecipeStepDto[];

  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true, message: 'Each tagId must be a valid UUID' })
  tagIds?: string[];
}

export class UpdateRecipeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Recipe title cannot be empty' })
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1440)
  cookingTimeMinutes?: number;

  @IsOptional()
  @IsEnum(Difficulty, { message: 'difficulty must be EASY, MEDIUM, or HARD' })
  difficulty?: Difficulty;

  @IsOptional()
  @IsUUID('all', { message: 'imageFileId must be a valid UUID' })
  imageFileId?: string | null;

  @IsOptional()
  @IsUUID('all', { message: 'categoryId must be a valid UUID' })
  categoryId?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one ingredient is required' })
  @ValidateNested({ each: true })
  @Type(() => CreateIngredientDto)
  ingredients?: CreateIngredientDto[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one preparation step is required' })
  @ValidateNested({ each: true })
  @Type(() => CreateRecipeStepDto)
  steps?: CreateRecipeStepDto[];

  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true, message: 'Each tagId must be a valid UUID' })
  tagIds?: string[];
}

export class UpdateRecipeStatusDto {
  @IsEnum(RecipeStatus, { message: 'status must be PUBLISHED or HIDDEN' })
  status: RecipeStatus;
}

export class QueryRecipesDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  q?: string;

  @IsOptional()
  @IsUUID('all', { message: 'categoryId must be a valid UUID' })
  categoryId?: string;

  @IsOptional()
  @IsUUID('all', { message: 'tagId must be a valid UUID' })
  tagId?: string;

  @IsOptional()
  @IsEnum(Difficulty, { message: 'difficulty must be EASY, MEDIUM, or HARD' })
  difficulty?: Difficulty;

  @IsOptional()
  @IsIn(['latest', 'rating', 'saves', 'time'], {
    message: 'sort must be latest, rating, saves, or time',
  })
  sort?: RecipeSortOption = 'latest';

  @IsOptional()
  @IsEnum(RecipeStatus, { message: 'status must be PUBLISHED or HIDDEN' })
  status?: RecipeStatus;

  @IsOptional()
  @IsUUID('all', { message: 'authorId must be a valid UUID' })
  authorId?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }): unknown => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean({ message: 'savedOnly must be a boolean' })
  savedOnly?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page must be an integer' })
  @Min(1, { message: 'page must be at least 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit must be an integer' })
  @Min(1, { message: 'limit must be at least 1' })
  @Max(50, { message: 'limit cannot exceed 50' })
  limit?: number;
}
