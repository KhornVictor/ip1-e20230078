import { Module } from '@nestjs/common';
import { MemberRecipesController } from './controllers/member-recipes.controller';

@Module({
  controllers: [MemberRecipesController],
})
export class MemberModule {}
