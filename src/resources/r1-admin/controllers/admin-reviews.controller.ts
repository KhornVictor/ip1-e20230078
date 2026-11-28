import { Controller, Delete, Param } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/domain.enums';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ReviewsService } from '../../../services/reviews.service';

@Controller('reviews')
@Roles(UserRole.ADMIN)
export class AdminReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Delete(':id')
  remove(@Param('id', ParseUuidPipe) id: string) {
    return this.reviewsService.remove(id);
  }
}
