import { Body, Controller, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CreateReportDto } from '../../../common/dto/report.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import type { AuthenticatedUser } from '../../../common/interfaces/auth-request.interface';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ReportsService } from '../../../services/reports.service';

@Controller('recipes')
@Roles(UserRole.USER, UserRole.MEMBER, UserRole.ADMIN)
export class UserReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post(':id/report')
  create(
    @Param('id', ParseUuidPipe) recipeId: string,
    @Body() dto: CreateReportDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.reportsService.create(recipeId, dto, user);
  }
}
