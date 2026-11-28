import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import type { AuthenticatedRequest } from '../interfaces/auth-request.interface';

/**
 * Flowchart Stage 4: Interceptor (Guards pass).
 * Executes after authentication/authorization guards pass and forwards
 * the verified request into the controller/pipe validation stage.
 */
@Injectable()
export class GuardsPassInterceptor implements NestInterceptor {
  private readonly logger = new Logger(GuardsPassInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.pipelineTrace = [
      ...(request.pipelineTrace ?? []),
      'interceptor:guards-pass',
    ];

    const actor = request.user
      ? `${request.user.role}:${request.user.id}`
      : 'PUBLIC';
    this.logger.debug(
      `Guards passed for ${request.method} ${request.originalUrl} (${actor})`,
    );

    return next.handle();
  }
}
