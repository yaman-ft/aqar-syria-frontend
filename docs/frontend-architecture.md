# Frontend architecture

The [Phase 14.5 recovery checkpoint](phase-14-5-recovery.md) documents the typed authentication state, separate organization context requests, current route boundaries and browser evidence.

PublicLayout and AccountLayout compose the shared MarketHeader and BrandLogo. The marketplace route group, each feature page and Leaflet load on demand. Route pages own URL synchronization and API state. MapCanvas receives pins and emits viewport, selection and cluster events. It owns Leaflet setup and teardown.

Registration uses Sanctum CSRF and establishes the Laravel web session before Angular confirms it through `/api/v1/me`. Unverified members go to `/auth/verify-email`. Verified members are routed by capability and continue to use the same in-memory Sanctum session. The shared header updates the unread count on visible-tab polling, focus, navigation and notification actions. See the [Phase 16.1 checkpoint](phase-16-1-progress.md) for role routes and acceptance evidence. Read-only marketplace calls live in `MarketApi`. Signals represent view state and RxJS cancels superseded requests. Stable public catalogs and the first location page are shared in memory. The filter picker requests other location pages on demand. The shared feedback service queues translated notifications for the root toast viewport. The account verification panel uses the existing Laravel endpoint after Sanctum CSRF initialization.

CSR updates titles, descriptions, canonical URLs and Open Graph metadata. Details add `RealEstateListing` JSON-LD from approved public fields. Detail URLs with a return-search query canonicalize to the plain listing URL. Filter combinations, maps, private pages and unavailable records emit noindex. Details remove stale public metadata after expiry or a server response that withdraws the listing.

## Hybrid rendering and sitemap

The current deployment is a static Angular SPA behind a same-origin Laravel routing split. SSR is pending a deployment that can route marketplace HTML to a Node renderer while Laravel retains API, Sanctum, Filament and Livewire routes. The Angular server must use a trusted configured Laravel origin, request-scoped state, an explicit public GET boundary and a timeout. Keep cookies and private transfer-state data out of public rendering. Configure a trusted canonical origin, keep personalized and unavailable output out of shared caches, and map Laravel detail 404/410 responses to actual document statuses rather than soft 404s. Keep map, auth and dashboard in CSR and Leaflet browser-only. Verify server HTML and hydration before release. [Angular hybrid rendering](https://angular.dev/guide/ssr).

Generate a sitemap from Laravel's canonical public listing visibility query. Include the homepage and unfiltered listings page, exclude maps, filtered URLs and private pages, and remove slugs on expiry, suspension or loss of eligibility. Publish sitemap updates through a server job or request-time endpoint with bounded caching and canonical host configuration. Split into sitemap indexes when needed. Do not prerender listing or filter combinations.

The [Phase 15.1 frontend checkpoint](phase-15-1-frontend.md) describes the guest and authenticated home route boundary, persistent locale and identity review.
