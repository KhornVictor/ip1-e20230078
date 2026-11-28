import { Module } from '@nestjs/common';
import { UserFavoritesController } from './controllers/user-favorites.controller';
import { UserFollowsController } from './controllers/user-follows.controller';
import { UserProfileController } from './controllers/user-profile.controller';
import { UserReportsController } from './controllers/user-reports.controller';
import { UserReviewsController } from './controllers/user-reviews.controller';

@Module({
  controllers: [
    UserProfileController,
    UserFavoritesController,
    UserReviewsController,
    UserFollowsController,
    UserReportsController,
  ],
})
export class UserModule {}
