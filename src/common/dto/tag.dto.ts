import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateTagDto {
  @IsString()
  @IsNotEmpty({ message: 'Tag name is required' })
  @MaxLength(80)
  name: string;
}

export class UpdateTagDto {
  @IsString()
  @IsNotEmpty({ message: 'Tag name is required' })
  @MaxLength(80)
  name: string;
}
