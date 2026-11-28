import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { Roles } from '../../../common/decorators/roles.decorator';
import {
  ModerateReportDto,
  QueryReportsDto,
} from '../../../common/dto/report.dto';
import { UserRole } from '../../../common/enums/domain.enums';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { ReportsService } from '../../../services/reports.service';

@Controller('moderation')
@Roles(UserRole.ADMIN)
export class AdminModerationController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get()
  findQueue(@Query() query: QueryReportsDto) {
    return this.reportsService.findQueue(query);
  }

  @Patch(':id')
  moderate(
    @Param('id', ParseUuidPipe) reportId: string,
    @Body() dto: ModerateReportDto,
  ) {
    return this.reportsService.moderate(reportId, dto);
  }
}
