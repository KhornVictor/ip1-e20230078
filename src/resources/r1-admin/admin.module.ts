import { Module } from '@nestjs/common';
import { AdminCategoriesController } from './controllers/admin-categories.controller';
import { AdminModerationController } from './controllers/admin-moderation.controller';
import { AdminRecipesController } from './controllers/admin-recipes.controller';
import { AdminReviewsController } from './controllers/admin-reviews.controller';
import { AdminTagsController } from './controllers/admin-tags.controller';
import { AdminUsersController } from './controllers/admin-users.controller';

@Module({
  controllers: [
    AdminUsersController,
    AdminCategoriesController,
    AdminTagsController,
    AdminRecipesController,
    AdminReviewsController,
    AdminModerationController,
  ],
})
export class AdminModule {}
