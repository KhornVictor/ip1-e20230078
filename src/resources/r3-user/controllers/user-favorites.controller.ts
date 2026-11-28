import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { FavoritesService } from '../../../services/favorites.service';

@Controller()
@Roles(UserRole.USER, UserRole.MEMBER, UserRole.ADMIN)
export class UserFavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get('favorites')
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.favoritesService.listForUser(user);
  }

  @Post('recipes/:id/favorite')
  @HttpCode(HttpStatus.OK)
  toggle(
    @Param('id', ParseUuidPipe) recipeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.favoritesService.toggle(recipeId, user);
  }

  @Delete('recipes/:id/favorite')
  remove(
    @Param('id', ParseUuidPipe) recipeId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.favoritesService.remove(recipeId, user);
  }
}
