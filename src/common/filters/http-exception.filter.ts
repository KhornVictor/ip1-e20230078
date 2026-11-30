import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { buildErrorResponse } from '../helper/response-structure.helper';

interface ParsedException {
  statusCode: number;
  message: string;
  error: string;
  details?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getDefaultErrorLabel(status: number): string {
  switch (status) {
    case 400:
      return 'Bad Request';
    case 401:
      return 'Unauthorized';
    case 403:
      return 'Forbidden';
    case 404:
      return 'Not Found';
    case 409:
      return 'Conflict';
    default:
      return status >= 500 ? 'Internal Server Error' : 'Request Error';
  }
}

function parseHttpException(exception: HttpException): ParsedException {
  const statusCode = exception.getStatus();
  const rawResponse = exception.getResponse();

  if (typeof rawResponse === 'string') {
    return {
      statusCode,
      message: rawResponse,
      error: getDefaultErrorLabel(statusCode),
    };
  }

  if (isRecord(rawResponse)) {
    const rawMsg = rawResponse.message;
    const message = Array.isArray(rawMsg)
      ? String(rawMsg[0] ?? 'Request error')
      : typeof rawMsg === 'string'
        ? rawMsg
        : exception.message;

    const details =
      rawResponse.details ?? (Array.isArray(rawMsg) ? rawMsg : undefined);

    const error =
      typeof rawResponse.error === 'string'
        ? rawResponse.error
        : getDefaultErrorLabel(statusCode);

    return { statusCode, message, error, details };
  }

  return {
    statusCode,
    message: exception.message,
    error: getDefaultErrorLabel(statusCode),
  };
}

function parseSequelizeOrUnknownError(exception: unknown): ParsedException {
  if (isRecord(exception) && typeof exception.name === 'string') {
    if (exception.name === 'SequelizeUniqueConstraintError') {
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'A record with the same unique value already exists',
        error: 'Conflict',
      };
    }

    if (exception.name === 'SequelizeForeignKeyConstraintError') {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Referenced resource does not exist or is in use',
        error: 'Bad Request',
      };
    }

    if (exception.name === 'SequelizeValidationError') {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message:
          typeof exception.message === 'string'
            ? exception.message
            : 'Database validation failed',
        error: 'Bad Request',
      };
    }
  }

  return {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Internal server error',
    error: 'Internal Server Error',
  };
}

interface ErrorWithDbDetails extends Error {
  parent?: { message?: string; code?: string };
  original?: { message?: string; code?: string };
  sql?: string;
}

function formatInternalErrorDetail(exception: unknown): {
  summary: string;
  stack?: string;
} {
  if (exception instanceof Error) {
    const dbErr = exception as ErrorWithDbDetails;
    const dbMsg = dbErr.parent?.message ?? dbErr.original?.message;
    const dbCode = dbErr.parent?.code ?? dbErr.original?.code;

    const parts = [
      `${exception.name}: ${exception.message}`,
      dbMsg && dbMsg !== exception.message
        ? `db=${dbMsg}${dbCode ? ` (${dbCode})` : ''}`
        : undefined,
      dbErr.sql ? `sql=${dbErr.sql}` : undefined,
    ].filter((part): part is string => Boolean(part));

    return {
      summary: parts.join(' | '),
      stack: exception.stack,
    };
  }

  let serialized = 'Unknown non-Error exception';
  if (typeof exception === 'string') {
    serialized = exception;
  } else {
    try {
      serialized = JSON.stringify(exception) ?? serialized;
    } catch {
      serialized = 'Unserializable exception value';
    }
  }

  return { summary: serialized };
}

/**
 * Flowchart Error Branch: Filter Exception Error -> Request Error (4XX) / 401 / 403
 * -> Response Structure.
 */
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const parsed =
      exception instanceof HttpException
        ? parseHttpException(exception)
        : parseSequelizeOrUnknownError(exception);

    if (parsed.statusCode >= 500) {
      const detail = formatInternalErrorDetail(exception);
      this.logger.error(
        `[5XX] ${request.method} ${request.originalUrl} (${parsed.statusCode}) -> ${detail.summary}`,
        detail.stack,
      );
    }

    const body = buildErrorResponse(
      parsed.statusCode,
      request.originalUrl,
      parsed.message,
      parsed.error,
      parsed.details,
    );

    response.status(parsed.statusCode).json(body);
  }
}
