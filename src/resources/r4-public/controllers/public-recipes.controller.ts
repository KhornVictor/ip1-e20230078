import { Controller, Get, Param, Query } from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { QueryRecipesDto } from '../../../common/dto/recipe.dto';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { RecipesService } from '../../../services/recipes.service';
import { ReviewsService } from '../../../services/reviews.service';

@Controller('recipes')
@Public()
export class PublicRecipesController {
  constructor(
    private readonly recipesService: RecipesService,
    private readonly reviewsService: ReviewsService,
  ) {}

  @Get()
  findAll(
    @Query() query: QueryRecipesDto,
    @CurrentUser() viewer?: AuthenticatedUser,
  ) {
    return this.recipesService.findAll(query, viewer);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUuidPipe) id: string,
    @CurrentUser() viewer?: AuthenticatedUser,
  ) {
    return this.recipesService.findOne(id, viewer);
  }

  @Get(':id/reviews')
  findReviews(
    @Param('id', ParseUuidPipe) recipeId: string,
    @CurrentUser() viewer?: AuthenticatedUser,
  ) {
    return this.reviewsService.findForRecipe(recipeId, viewer);
  }
}
