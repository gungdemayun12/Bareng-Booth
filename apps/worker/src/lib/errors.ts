import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { Context } from 'hono'
import type { ApiErrorCode, ApiFailure, ApiSuccess } from '@barengbooth/shared'
import { ERROR_HTTP_STATUS } from '@barengbooth/shared'

/** Error aplikasi yang dipetakan otomatis ke response JSON oleh `app.onError`. */
export class AppError extends Error {
  readonly code: ApiErrorCode
  readonly status: ContentfulStatusCode
  readonly details?: unknown

  constructor(code: ApiErrorCode, message: string, details?: unknown) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.status = (
      details === undefined && code === 'VALIDATION_ERROR' ? 422 : ERROR_HTTP_STATUS[code]
    ) as ContentfulStatusCode
    this.details = details
  }
}

export function ok<T>(c: Context, data: T, status: ContentfulStatusCode = 200) {
  const body: ApiSuccess<T> = { success: true, data }
  return c.json(body, status)
}

export function fail(c: Context, code: ApiErrorCode, message: string, details?: unknown) {
  const status = ERROR_HTTP_STATUS[code] as ContentfulStatusCode
  const body: ApiFailure = {
    success: false,
    error: { code, message, ...(details === undefined ? {} : { details }) },
  }
  return c.json(body, status)
}

export function errorResponse(error: AppError) {
  const body: ApiFailure = {
    success: false,
    error: {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    },
  }
  return { body, status: error.status }
}
