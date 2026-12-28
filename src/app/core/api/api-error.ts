import { HttpErrorResponse } from '@angular/common/http';

type ApiError =
  | 'network'
  | 'guest'
  | 'forbidden'
  | 'resourceMissing'
  | 'conflict'
  | 'expired'
  | 'uploadTooLarge'
  | 'invalid'
  | 'limited'
  | 'serverError'
  | 'unavailable';

export function apiError(error: unknown): ApiError {
  const status = error instanceof HttpErrorResponse ? error.status : null;
  switch (status) {
    case 0:
      return 'network';
    case 401:
      return 'guest';
    case 403:
      return 'forbidden';
    case 404:
      return 'resourceMissing';
    case 409:
      return 'conflict';
    case 413:
      return 'uploadTooLarge';
    case 419:
      return 'expired';
    case 422:
      return 'invalid';
    case 429:
      return 'limited';
    case 500:
      return 'serverError';
    default:
      return 'unavailable';
  }
}
