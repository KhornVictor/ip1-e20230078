import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { FollowsService } from '../../../services/follows.service';

@Controller('chefs')
@Roles(UserRole.USER, UserRole.MEMBER, UserRole.ADMIN)
export class UserFollowsController {
  constructor(private readonly followsService: FollowsService) {}

  @Post(':id/follow')
  @HttpCode(HttpStatus.OK)
  toggleFollow(
    @Param('id', ParseUuidPipe) targetUserId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.followsService.toggleFollow(targetUserId, user);
  }
}
