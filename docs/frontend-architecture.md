# Frontend architecture

PublicLayout and AccountLayout compose the shared MarketHeader and BrandLogo. The marketplace route group, each feature page and Leaflet are loaded on demand. Route pages own URL synchronization and API state. MapCanvas receives pins as inputs and emits viewport, selection and cluster events. It owns Leaflet setup, rendering and teardown.

Existing guards and the in-memory Sanctum session remain in core. Read-only marketplace calls live in `MarketApi`. Signals represent view state and RxJS cancels superseded search and map requests. Reference data is cached in memory. The shared feedback service queues translated notifications for a single root toast viewport. The account verification panel uses the existing Laravel verification endpoint after Sanctum CSRF initialization.

Public routes update document titles, descriptions, canonical and Open Graph URLs. Details add `RealEstateListing` JSON-LD from public fields. Shared detail query strings canonicalize to the plain listing URL. Filter combinations, map, private pages and unavailable records have noindex. Production should generate a sitemap from canonical public listing slugs and remove expired slugs as publication changes.

SSR is pending. The SPA and same-origin Laravel proxy currently lack a server deployment that resolves API origins and maps removed listings to HTTP 404. Supported Angular SSR should use a fixed Laravel origin, request-scoped state, browser-only Leaflet and no authentication cookie forwarding for these public routes. Client metadata is not evidence of crawl coverage or server-side status codes. [Angular hybrid rendering](https://angular.dev/guide/ssr).
