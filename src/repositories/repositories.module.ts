import { Global, Module } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository';
import { FavoritesRepository } from './favorites.repository';
import { FilesRepository } from './files.repository';
import { FollowsRepository } from './follows.repository';
import { RecipesRepository } from './recipes.repository';
import { RefreshTokensRepository } from './refresh-tokens.repository';
import { ReportsRepository } from './reports.repository';
import { ReviewsRepository } from './reviews.repository';
import { TagsRepository } from './tags.repository';
import { UsersRepository } from './users.repository';

const ALL_REPOSITORIES = [
  UsersRepository,
  RefreshTokensRepository,
  CategoriesRepository,
  TagsRepository,
  RecipesRepository,
  ReviewsRepository,
  FavoritesRepository,
  FollowsRepository,
  ReportsRepository,
  FilesRepository,
];

@Global()
@Module({
  providers: ALL_REPOSITORIES,
  exports: ALL_REPOSITORIES,
})
export class RepositoriesModule {}
