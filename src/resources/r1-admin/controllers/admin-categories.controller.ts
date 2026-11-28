import { Body, Controller, Delete, Param, Patch, Post } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
} from '../../../common/dto/category.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { CategoriesService } from '../../../services/categories.service';

@Controller('categories')
@Roles(UserRole.ADMIN)
export class AdminCategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Post()
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUuidPipe) id: string) {
    return this.categoriesService.remove(id);
  }
}
