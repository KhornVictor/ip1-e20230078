import { Body, Controller, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UpsertReviewDto } from '../../../common/dto/review.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ReviewsService } from '../../../services/reviews.service';

@Controller('recipes')
@Roles(UserRole.USER, UserRole.MEMBER, UserRole.ADMIN)
export class UserReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post(':id/reviews')
  upsert(
    @Param('id', ParseUuidPipe) recipeId: string,
    @Body() dto: UpsertReviewDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reviewsService.upsert(recipeId, dto, user);
  }
}
