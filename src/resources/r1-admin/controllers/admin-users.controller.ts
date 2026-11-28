import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import { QueryUsersDto, UpdateUserRoleDto } from '../../../common/dto/user.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { UsersService } from '../../../services/users.service';

@Controller('users')
@Roles(UserRole.ADMIN)
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  findAll(@Query() query: QueryUsersDto) {
    return this.usersService.findAll(query);
  }

  @Patch(':id/role')
  updateRole(
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateUserRoleDto,
  ) {
    return this.usersService.updateRole(id, dto);
  }
}
