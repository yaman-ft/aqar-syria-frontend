import { HttpErrorResponse } from '@angular/common/http';

type ApiError =
  'network' | 'guest' | 'forbidden' | 'expired' | 'invalid' | 'limited' | 'unavailable';

export function apiError(error: unknown): ApiError {
  const status = error instanceof HttpErrorResponse ? error.status : null;
  switch (status) {
    case 0:
      return 'network';
    case 401:
      return 'guest';
    case 403:
      return 'forbidden';
    case 419:
      return 'expired';
    case 422:
      return 'invalid';
    case 429:
      return 'limited';
    default:
      return 'unavailable';
  }
}
