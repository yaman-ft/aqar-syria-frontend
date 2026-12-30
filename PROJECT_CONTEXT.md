# Marketplace project context

The [Phase 17.3 frontend checkpoint](docs/phase-17-3-frontend.md) tracks the dedicated organization workspace, scoped Laravel reads, contact approval, and isolated browser evidence. The [workspace completion matrix](docs/organization-workspace-completion.md) records remaining contract gaps.

Phase 17.5 completes contact notification polling, authorized notification navigation and shared action feedback. See [contact notifications](docs/phase-17-5-contact-notifications.md).

The disposable HTTPS client preview and its security limitations are documented in [client preview environment](docs/client-preview-environment.md).

The [Phase 17.2 frontend checkpoint](docs/phase-17-2-frontend.md) tracks independent company onboarding, the managed public location diagnosis, and isolated Laravel and PostgreSQL browser verification.

The [Phase 17.1 frontend checkpoint](docs/phase-17-1-frontend.md) tracks the company registration contract blocker, personal owner navigation correction and existing application lifecycle. See [account registration and onboarding](docs/account-registration-and-onboarding.md) for verified payloads and routes.

The [Phase 17 frontend checkpoint](docs/phase-17-frontend.md) tracks verified backend contracts, map and contact regressions, and the organization workspace.

The [Phase 16.1 stabilization checkpoint](docs/phase-16-1-progress.md) covers authentication, notifications, geographic validation, media and marketplace acceptance. The [Phase 16 checkpoint](docs/phase-16-progress.md) covers the personal owner workspace and its read API. See [owner workspace](docs/owner-workspace.md) for routes and authorization.

The [Phase 15 checkpoint](docs/phase-15-progress.md) covers the seeker workspace, preference lifecycle, recommendation contract and browser evidence.

## Phase 14 baseline and live status

Phase 14 acceptance started on a clean `foundation-frontend` at `c1624ab9a3db146fb38d54f3eacbd8ae1ef7dbe4`. Laravel at `C:/laragon/www/aqar-syria-backend-main` is on `foundation-auth-updates` at `f3b7247b92b6acc80dbf00b74a15920f36e1ad78`.

The [Phase 14 checkpoint](docs/phase-14-progress.md) records current acceptance. The [integration notes](docs/backend-api-integration.md) record the live development and isolated fixture environments. The [design system](docs/design-system.md), [screen inventory](docs/ui-ux-screen-inventory.md) and [frontend architecture](docs/frontend-architecture.md) cover the current design assets, browser review and SEO scope.

## Backend baseline

In Phase 13 the backend was inspected remotely because there was no sibling checkout and the development service did not respond. Phase 14 confirmed the local checkout, matching remote branch revision and working local service.

Reviewed Laravel routing, OpenAPI contracts, controllers, resources, middleware, session and panel configuration. The backend stack is PHP 8.5, Laravel 13, Sanctum 4, PostgreSQL, Spatie Permission 8, Filament 5.12.7 and Livewire 4.4.13. The current locked Composer audit supersedes the historical Phase 12 audit. See the [integration notes](docs/backend-api-integration.md) for the current results.

## Sessions and permissions

The [Phase 14.5 recovery checkpoint](docs/phase-14-5-recovery.md) records the current authorization and frontend state boundaries.

- Marketplace authentication uses Sanctum and the session cookie. It rejects canonical website administrators and sessions with a Filament identity marker. Marketplace login rotates the session and clears stale organization and panel data.
- Filament shares the Laravel web guard and requires its own login, current admin permissions and a marker tied to the account and session ID. Platform API routes use those checks as well. MFA enrollment is required where configured. Browser logout invalidates the shared Laravel session.
- Angular keeps one in-memory session state. Guest, forbidden and service-unavailable outcomes are distinct. Context refresh and switching are separate, and every protected operation is still authorized by Laravel.

## Wire contracts and precision

The foundation uses `GET /api/v1/listings`, `GET /api/v1/countries`, `GET /api/v1/me`, `GET /api/v1/me/organization-context` and Sanctum login/logout. DTOs project the fields needed in Phase 13. Laravel returns `data` envelopes. Public listing IDs, user IDs, organization and membership IDs and reference IDs are JSON numbers. Physical properties and listing media use UUIDs. Listing price is a decimal string and is passed through unchanged. The frontend rejects unsafe consumed numeric IDs after parsing. Precision already lost in JSON parsing cannot be restored. Laravel must serialize potentially unsafe 64-bit identifiers as strings and update the OpenAPI schemas before those values can be supported.

## Routing and email links

The [registration and verification notes](docs/registration.md) cover the isolated reproduction, post-commit mail handling, and the verified onboarding contracts.

Run Angular and Laravel on the same hostname during development, using ports 4200 and 8000 respectively. Preserve Origin/Referer through the development proxy. Open Filament directly on the trusted Laravel origin. Production routing sends `/api/**`, `/sanctum/**`, `/admin/**`, Livewire paths, published Filament assets and other verified Laravel endpoints including `/up` to Laravel before the Angular SPA fallback. Preserve the public host, scheme and query for signed URLs. Keep private responses out of proxy caches and never expose attachment storage.

Source review confirmed the signed Laravel route `GET /api/v1/email/verify/{id}/{hash}` with `expires` and `signature`. Preserve the original URL. The password broker emits `SPA_URL/reset-password?token=…&email=…`. The invitation mailer emits `SPA_URL/organization-invitations/respond#token=…` for the verified recipient, whose authenticated POST goes to the accept or reject endpoint. These two frontend workflows are deferred. Live mail delivery and link checks require an available backend.

## Frontend baseline and design

Uses Angular 22.3.4, PrimeNG 22.1.6, Tailwind 4.3.5, TypeScript 6.0.3 and Node 26.15.1. Angular's published [version matrix](https://angular.dev/reference/versions) and PrimeNG's registry peer dependencies cover the selected versions. Angular 22.3.4 is outside the affected ranges of [CVE-2025-66035](https://github.com/advisories/GHSA-58c5-g7wp-6w37) and [CVE-2026-111753](https://github.com/advisories/GHSA-jfgx-762w-99vr). The app uses Angular's supported HttpClient XSRF integration and fixed relative endpoints. SSR is deferred and the API opts out of transfer caching.

The five supplied references are available locally. The original raster brand assets and existing responsive hero are in `public/`. The shared shell uses the teal palette, Arabic-first RTL and local Tajawal/Inter. English changes the document language and direction. PrimeNG 22.1.6 remains inactive and marketplace controls use native Angular and HTML implementations.

## Integration status

The development proxy passed read-only endpoint checks. The live development catalog returned no listings. Positive listing, gallery, map and account scenarios passed in an isolated Laravel environment. The browser exercised real Sanctum signup, login, verification resend and logout with a test mail transport. Delivery through a real mailbox and signed-link acceptance in the deployment environment remain pending. The [detail API proposal](docs/public-listing-api-gap.md) describes the backend fields needed for approved public facts.

[Phase 15.1 frontend](docs/phase-15-1-frontend.md) records the current authenticated home, locale and verification work.
