import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  QueryRecipesDto,
  UpdateRecipeDto,
  UpdateRecipeStatusDto,
} from '../../../common/dto/recipe.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { RecipesService } from '../../../services/recipes.service';

@Controller('recipes')
@Roles(UserRole.ADMIN)
export class AdminRecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  @Get()
  findAll(
    @Query() query: QueryRecipesDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.recipesService.findAll(query, admin);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.recipesService.findOne(id, admin);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateRecipeDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.recipesService.update(id, dto, admin);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateRecipeStatusDto,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.recipesService.updateStatus(id, dto, admin);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() admin: AuthenticatedUser,
  ) {
    return this.recipesService.remove(id, admin);
  }
}
