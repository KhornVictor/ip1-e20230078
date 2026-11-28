import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  CreateRecipeDto,
  QueryRecipesDto,
  UpdateRecipeDto,
} from '../../../common/dto/recipe.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { RecipesService } from '../../../services/recipes.service';

@Controller('recipes')
@Roles(UserRole.MEMBER, UserRole.ADMIN)
export class MemberRecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get()
  findMine(
    @Query() query: QueryRecipesDto,
    @CurrentUser() member: AuthenticatedUser,
  ) {
    return this.recipesService.findAll(query, member, {
      forceAuthorId: member.id,
    });
  }

  @Post()
  create(
    @Body() dto: CreateRecipeDto,
    @CurrentUser() member: AuthenticatedUser,
  ) {
    return this.recipesService.create(dto, member);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateRecipeDto,
    @CurrentUser() member: AuthenticatedUser,
  ) {
    return this.recipesService.update(id, dto, member);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() member: AuthenticatedUser,
  ) {
    return this.recipesService.remove(id, member);
  }
}
