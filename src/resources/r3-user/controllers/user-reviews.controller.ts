import { Body, Controller, Delete, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CreateReviewDto } from '../../../common/dto/review.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ReviewsService } from '../../../services/reviews.service';

@Controller('recipes')
@Roles(UserRole.USER, UserRole.MEMBER, UserRole.ADMIN)
export class UserReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post(':id/reviews')
  create(
    @Param('id', ParseUuidPipe) recipeId: string,
    @Body() dto: CreateReviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.create(recipeId, dto, user);
  }

  @Post(':id/reviews/:parentId/replies')
  reply(
    @Param('id', ParseUuidPipe) recipeId: string,
    @Param('parentId', ParseUuidPipe) parentId: string,
    @Body() dto: CreateReviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.create(recipeId, { ...dto, parentId }, user);
  }

  @Delete(':id/reviews/:reviewId')
  remove(
    @Param('id', ParseUuidPipe) recipeId: string,
    @Param('reviewId', ParseUuidPipe) reviewId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.removeForRecipe(recipeId, reviewId, user);
  }
}
