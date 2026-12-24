import { DOCUMENT } from '@angular/common';
import { provideHttpClient, withXsrfConfiguration } from '@angular/common/http';
import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';

function routePath(snapshot: ActivatedRouteSnapshot): string {
  return [
    ...snapshot.url.map((segment) => segment.path),
    ...(snapshot.firstChild ? [routePath(snapshot.firstChild)] : []),
  ].join('/');
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition, from, to }) => {
          if (
            routePath(from) === routePath(to) ||
            inject(DOCUMENT).defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches
          ) {
            transition.skipTransition();
          }
        },
      }),
    ),
    provideHttpClient(
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
    ),
  ],
};
