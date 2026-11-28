import { Injectable } from '@nestjs/common';
import {
  ModerationAction,
  type CreateReportDto,
  type ModerateReportDto,
  type QueryReportsDto,
} from '../common/dto/report.dto';
import { ReportStatus } from '../common/enums/domain.enums';
import { toPaginatedEnvelope } from '../common/helper/response-structure.helper';
import type { ControllerResponseEnvelope } from '../common/interfaces/api-response.interface';
import type { AuthenticatedUser } from '../common/interfaces/auth-request.interface';
import { RecipesRepository } from '../repositories/recipes.repository';
import { ReportsRepository } from '../repositories/reports.repository';
import type { RecipeReportModel } from '../resources/database/models/recipe-report.model';
import { SharedDataService } from './shared-data.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly reportsRepository: ReportsRepository,
    private readonly recipesRepository: RecipesRepository,
    private readonly sharedDataService: SharedDataService,
  ) {}

  async create(
    recipeId: string,
    dto: CreateReportDto,
    actor: AuthenticatedUser,
  ) {
    this.sharedDataService.ensureExists(
      await this.recipesRepository.findById(recipeId),
      'Recipe',
      recipeId,
    );

    const cleanedCategory = this.sharedDataService.cleanOptionalText(
      dto.violationCategory,
    );
    const cleanedReason = this.sharedDataService.cleanText(dto.reason);
    const fullReason = cleanedCategory
      ? `[${cleanedCategory}] ${cleanedReason}`
      : cleanedReason;

    const created = await this.reportsRepository.create({
      recipeId,
      reporterId: actor.id,
      reason: fullReason,
      status: ReportStatus.PENDING,
    });

    const detail = await this.reportsRepository.findDetailById(created.id);
    return this.toCleanReport(detail ?? created);
  }

  async findQueue(
    query: QueryReportsDto,
  ): Promise<
    ControllerResponseEnvelope<ReturnType<ReportsService['toCleanReport']>[]>
  > {
    const { page, limit, offset } = this.sharedDataService.normalizePagination(
      query.page ?? 1,
      query.limit ?? 20,
    );

    const { rows, count } = await this.reportsRepository.findModerationQueue(
      offset,
      limit,
      query.status,
    );

    const items = rows.map((row) => this.toCleanReport(row));
    const meta = this.sharedDataService.buildPaginationMeta(count, page, limit);
    return toPaginatedEnvelope(items, meta);
  }

  async moderate(reportId: string, dto: ModerateReportDto) {
    const report = this.sharedDataService.ensureExists(
      await this.reportsRepository.findDetailById(reportId),
      'Report',
      reportId,
    );

    if (dto.action === ModerationAction.HIDE_RECIPE) {
      await this.reportsRepository.resolveAndHideRecipe(
        report,
        report.recipeId,
      );
    } else {
      await this.reportsRepository.updateInstance(report, {
        status: ReportStatus.DISMISSED,
      });
    }

    const refreshed = await this.reportsRepository.findDetailById(reportId);
    return this.toCleanReport(refreshed ?? report);
  }

  private toCleanReport(report: RecipeReportModel) {
    return {
      id: report.id,
      reason: report.reason,
      status: report.status,
      recipeId: report.recipeId,
      reporterId: report.reporterId,
      createdAt: report.createdAt,
      updatedAt: report.updatedAt,
      recipe: report.recipe
        ? {
            id: report.recipe.id,
            title: report.recipe.title,
            status: report.recipe.status,
            authorId: report.recipe.authorId,
          }
        : null,
      reporter: report.reporter
        ? this.sharedDataService.sanitizeUserSummary(report.reporter)
        : null,
    };
  }
}
