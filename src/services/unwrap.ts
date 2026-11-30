import axios from 'axios'
import type {
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  PaginatedData,
  PaginationMeta,
} from '@/api/types'

const DEFAULT_META: PaginationMeta = {
  totalItems: 0,
  page: 1,
  limit: 9,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
}

export function unwrapData<T>(payload: ApiSuccessEnvelope<T> | T): T {
  if (
    payload &&
    typeof payload === 'object' &&
    'data' in payload &&
    payload.data !== undefined
  ) {
    return payload.data
  }
  return payload as T
}

export function unwrapPaginated<T>(
  payload: ApiSuccessEnvelope<T[]> | { data: T[]; meta?: PaginationMeta } | T[],
): PaginatedData<T> {
  if (Array.isArray(payload)) {
    return {
      items: payload,
      meta: { ...DEFAULT_META, totalItems: payload.length },
    }
  }

  const items = Array.isArray(payload?.data) ? payload.data : []
  const meta = payload?.meta ?? {
    ...DEFAULT_META,
    totalItems: items.length,
  }
  return { items, meta }
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = 'Unexpected server error occurred.',
): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as ApiErrorEnvelope | undefined
    if (body?.details && body.details.length > 0 && body.details[0]) {
      return body.details[0]
    }
    if (Array.isArray(body?.message) && body.message[0]) {
      return body.message[0]
    }
    if (typeof body?.message === 'string' && body.message.trim()) {
      return body.message
    }
    if (error.message) {
      return error.message
    }
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}
