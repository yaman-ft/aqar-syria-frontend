import { catchError, map, Observable, of, startWith } from 'rxjs';
import { apiError } from '../../core/api/api-error';

type ReadState<T> =
  | { kind: 'loading' }
  | { kind: 'ready'; value: T }
  | { kind: 'error'; error: ReturnType<typeof apiError> };

export function readState<T>(request: Observable<T>): Observable<ReadState<T>> {
  return request.pipe(
    map((value): ReadState<T> => ({ kind: 'ready', value })),
    startWith({ kind: 'loading' } as const),
    catchError((error: unknown) => of({ kind: 'error', error: apiError(error) } as const)),
  );
}
