import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  ControllerResponseEnvelope,
  PaginationMeta,
} from '../interfaces/api-response.interface';

function isResponseEnvelope<T>(
  payload: unknown,
): payload is ControllerResponseEnvelope<T> {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'data' in payload &&
    ('meta' in payload || 'message' in payload)
  );
}

/** Formats all successful controller data into the unified response envelope. */
export function buildSuccessResponse<T>(
  statusCode: number,
  path: string,
  payload: T | ControllerResponseEnvelope<T>,
): ApiSuccessResponse<T> {
  const timestamp = new Date().toISOString();

  if (isResponseEnvelope<T>(payload)) {
    const response: ApiSuccessResponse<T> = {
      success: true,
      statusCode,
      message: payload.message ?? 'Request successful',
      data: payload.data,
      timestamp,
      path,
    };
    if (payload.meta) {
      response.meta = payload.meta;
    }
    return response;
  }

  return {
    success: true,
    statusCode,
    message: 'Request successful',
    data: payload,
    timestamp,
    path,
  };
}

/** Formats all error outputs (401, 403, 4XX, 5XX) into the unified response envelope. */
export function buildErrorResponse(
  statusCode: number,
  path: string,
  message: string,
  error: string,
  details?: unknown,
): ApiErrorResponse {
  const response: ApiErrorResponse = {
    success: false,
    statusCode,
    message,
    error,
    timestamp: new Date().toISOString(),
    path,
  };

  if (details !== undefined) {
    response.details = details;
  }

  return response;
}

/** Convenience helper to return paginated results with optional custom message. */
export function toPaginatedEnvelope<T>(
  items: T[],
  meta: PaginationMeta,
  message = 'Request successful',
): ControllerResponseEnvelope<T[]> {
  return {
    data: items,
    meta,
    message,
  };
}
