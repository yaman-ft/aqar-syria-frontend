# Marketplace project context

## Phase 14 baseline and live status

The frontend is on `foundation-frontend` at `8e686bca80420178d185d20e5ba6656cb50dca63` plus the Phase 14 working tree. The local backend was located at `C:/laragon/www/aqar-syria-backend-main`, on `foundation-auth-updates` at the reviewed `f3b7247b92b6acc80dbf00b74a15920f36e1ad78`. Its working tree was clean before and after read-only tests.

The [Phase 14 integration notes](docs/backend-api-integration.md) supersede the Phase 13 connectivity observations below. The [design system](docs/design-system.md), [screen inventory](docs/ui-ux-screen-inventory.md) and [frontend architecture](docs/frontend-architecture.md) record the current design assets, responsive review and client SEO scope.

## Backend baseline

Inspected remotely on GitHub at [f3b7247b92b6acc80dbf00b74a15920f36e1ad78](https://github.com/yaman-ft/aqar-syria-backend/commit/f3b7247b92b6acc80dbf00b74a15920f36e1ad78), the supplied Phase 12 revision for `foundation-auth-updates`. No local sibling checkout was found and `localhost:8000` did not respond. Local revision and ancestry are unverified. Backend inspection was read-only.

Reviewed `routes/api.php`, `routes/web.php`, `docs/openapi-{auth,search,reference-data,organizations}.json`, application controllers, resources, middleware, session configuration and panel configuration. The backend stack is PHP 8.5, Laravel 13, Sanctum 4, PostgreSQL, Spatie Permission 8, Filament 5.12.7 and Livewire 4.4.13. Phase 12 reported 53 Composer advisories across 11 affected pre-existing packages, including 10 high severity. Independent backend remediation and re-audit are required before production.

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

Run Angular and Laravel on the same hostname during development, using ports 4200 and 8000 respectively. Preserve Origin/Referer through the development proxy. Open Filament directly on the trusted Laravel origin. Production routing sends `/api/**`, `/sanctum/**`, `/admin/**`, Livewire paths, published Filament assets and other verified Laravel endpoints including `/up` to Laravel before the Angular SPA fallback. Preserve the public host, scheme and query for signed URLs. Keep private responses out of proxy caches and never expose attachment storage.

Source review confirmed the signed Laravel route `GET /api/v1/email/verify/{id}/{hash}` with `expires` and `signature`. Preserve the original URL. The password broker emits `SPA_URL/reset-password?token=…&email=…`. The invitation mailer emits `SPA_URL/organization-invitations/respond#token=…` for the verified recipient, whose authenticated POST goes to the accept or reject endpoint. These two frontend workflows are deferred. Live mail delivery and link checks require an available backend.

## Frontend baseline and design

Uses Angular 22.3.4, PrimeNG 22.1.6, Tailwind 4.3.5, TypeScript 6.0.3 and Node 26.15.1. Angular's published [version matrix](https://angular.dev/reference/versions) and PrimeNG's registry peer dependencies cover the selected versions. Angular 22.3.4 is outside the affected ranges of [CVE-2025-66035](https://github.com/advisories/GHSA-58c5-g7wp-6w37) and [CVE-2026-111753](https://github.com/advisories/GHSA-jfgx-762w-99vr). The app uses Angular's supported HttpClient XSRF integration and fixed relative endpoints. SSR is deferred and the API opts out of transfer caching.

No original screens, screenshots, or design-reference files were available in the workspace. The supplied teal marketplace palette, Arabic-first RTL layout and local Tajawal/Inter font files anchor the shared shell. English changes both language and document direction. Visual parity with the original screens is unverified.

## Integration status

The Angular dev server returned HTTP 200 on port 4213, used because 4200 was occupied. The listings proxy returned HTTP 502 and the direct backend health check could not connect on port 8000. Live reference data, listings, guest session, cookies, mail links and browser authentication remain unexecuted. Automated tests use intercepted HTTP requests and a test cookie.
