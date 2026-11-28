import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../../../common/decorators/public.decorator';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { CategoriesService } from '../../../services/categories.service';
import { FollowsService } from '../../../services/follows.service';
import { TagsService } from '../../../services/tags.service';
import { UsersService } from '../../../services/users.service';

@Controller()
@Public()
export class PublicCatalogController {
  constructor(
    private readonly categoriesService: CategoriesService,
    private readonly tagsService: TagsService,
    private readonly usersService: UsersService,
    private readonly followsService: FollowsService,
  ) {}

  @Get('categories')
  findAllCategories() {
    return this.categoriesService.findAll();
  }

  @Get('categories/:id')
  findCategory(@Param('id', ParseUuidPipe) id: string) {
    return this.categoriesService.findOne(id);
  }

  @Get('tags')
  findAllTags() {
    return this.tagsService.findAll();
  }

  @Get('tags/:id')
  findTag(@Param('id', ParseUuidPipe) id: string) {
    return this.tagsService.findOne(id);
  }

  @Get('chefs/:id')
  findChef(@Param('id', ParseUuidPipe) id: string) {
    return this.usersService.findPublicProfile(id);
  }

  @Get('chefs/:id/followers')
  findChefFollowers(@Param('id', ParseUuidPipe) id: string) {
    return this.followsService.listFollowers(id);
  }

  @Get('chefs/:id/following')
  findChefFollowing(@Param('id', ParseUuidPipe) id: string) {
    return this.followsService.listFollowing(id);
  }
}
