import { Body, Controller, Delete, Param, Patch, Post } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CreateTagDto, UpdateTagDto } from '../../../common/dto/tag.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { TagsService } from '../../../services/tags.service';

@Controller('tags')
@Roles(UserRole.ADMIN)
export class AdminTagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Post()
  create(@Body() dto: CreateTagDto) {
    return this.tagsService.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUuidPipe) id: string, @Body() dto: UpdateTagDto) {
    return this.tagsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUuidPipe) id: string) {
    return this.tagsService.remove(id);
  }
}
