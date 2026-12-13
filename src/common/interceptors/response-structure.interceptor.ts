import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { map, type Observable } from 'rxjs';
import type { ApiSuccessResponse } from '../interfaces/api-response.interface';
import { buildSuccessResponse } from '../helper/response-structure.helper';

/**
 * Flowchart Final Stage: Interceptor (Response Structure).
 * Wraps successful service/controller Data outputs into a consistent JSON envelope,
 * while passing raw file streams through untouched.
 */
@Injectable()
export class ResponseStructureInterceptor<T> implements NestInterceptor<
  T,
  ApiSuccessResponse<T> | StreamableFile
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T> | StreamableFile> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    return next.handle().pipe(
      map((payload) => {
        if (payload instanceof StreamableFile) {
          return payload;
        }
        return buildSuccessResponse(
          response.statusCode || 200,
          request.originalUrl,
          payload,
        );
      }),
    );
  }
}
