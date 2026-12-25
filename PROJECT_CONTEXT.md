# Marketplace project context

## Phase 14 baseline and live status

Phase 14 acceptance started on a clean `foundation-frontend` at `c1624ab9a3db146fb38d54f3eacbd8ae1ef7dbe4`. Laravel at `C:/laragon/www/aqar-syria-backend-main` is on `foundation-auth-updates` at `f3b7247b92b6acc80dbf00b74a15920f36e1ad78`.

The [Phase 14 checkpoint](docs/phase-14-progress.md) records current acceptance. The [integration notes](docs/backend-api-integration.md) record the live development and isolated fixture environments. The [design system](docs/design-system.md), [screen inventory](docs/ui-ux-screen-inventory.md) and [frontend architecture](docs/frontend-architecture.md) cover the current design assets, browser review and SEO scope.

## Backend baseline

In Phase 13 the backend was inspected remotely because there was no sibling checkout and the development service did not respond. Phase 14 confirmed the local checkout, matching remote branch revision and working local service.

Reviewed Laravel routing, OpenAPI contracts, controllers, resources, middleware, session and panel configuration. The backend stack is PHP 8.5, Laravel 13, Sanctum 4, PostgreSQL, Spatie Permission 8, Filament 5.12.7 and Livewire 4.4.13. The current locked Composer audit supersedes the historical Phase 12 audit. See the [integration notes](docs/backend-api-integration.md) for the current results.

## Sessions and permissions

- Marketplace login signs out the current device on the web guard and logs in the active user. Laravel rotates the session and CSRF token. A marketplace login does not establish a valid panel marker.
- Filament login uses the same web guard and records the user ID and current session ID after successful panel authentication. If the cookie scope is shared, Angular may see that account on the next `/me` request. Sanctum separately requires a stateful request with a session. The branch enables `statefulApi()` in `bootstrap/app.php` and uses Sanctum defaults with environment configuration; it has no checked-in `config/sanctum.php`. Session storage defaults to database.
- Both Angular logout and Filament 5.12.7's logout invalidate the Laravel session and regenerate the CSRF token. With a shared cookie, either logout affects both surfaces. A rotated session ID also invalidates the previous panel marker, even when the new session still has a marketplace user.
- Panel requests reload the user and require an active, verified website administrator with both platform access permissions and the matching panel marker. Attachments also require TOTP enrollment when MFA is mandatory. Production or `ADMIN_REQUIRE_MFA=true` requires MFA.
- Suspending a marketplace account removes its stored database sessions and remember token. The active-account middleware also invalidates a surviving session on the next protected request and returns 403. An absent session returns 401. Angular refreshes on protected navigation and window focus, stores session state only in memory and clears state on a failed account check or logout.
- `spa.auth` requires a stateful web session and active account. `marketplace.auth` adds email verification. Organization context is a server-side preference scoped to the current account and revalidated against active membership. Roles and context inform UI only. Laravel enforces explicit employee grants and property/listing assignments on each protected action. Revoked platform rights are rechecked on panel requests, while a revoked membership can clear the selected context. Angular does not infer grants from legacy role labels.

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
