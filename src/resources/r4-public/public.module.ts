import { Module } from '@nestjs/common';
import { PublicCatalogController } from './controllers/public-catalog.controller';
import { PublicRecipesController } from './controllers/public-recipes.controller';

@Module({
  controllers: [PublicCatalogController, PublicRecipesController],
})
export class PublicModule {}
