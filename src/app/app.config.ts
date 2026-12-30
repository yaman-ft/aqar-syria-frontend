import { DOCUMENT, registerLocaleData } from '@angular/common';
import arabicLocale from '@angular/common/locales/ar';
import { provideHttpClient, withXhr, withXsrfConfiguration } from '@angular/common/http';
import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  RouteReuseStrategy,
  provideRouter,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';
import { OwnerRouteReuse } from './features/owner/owner-route-reuse';

function routePath(snapshot: ActivatedRouteSnapshot): string {
  return [
    ...snapshot.url.map((segment) => segment.path),
    ...(snapshot.firstChild ? [routePath(snapshot.firstChild)] : []),
  ].join('/');
}

registerLocaleData(arabicLocale);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: RouteReuseStrategy, useClass: OwnerRouteReuse },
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
      withXhr(),
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
    ),
  ],
};
