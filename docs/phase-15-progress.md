# Phase 15

## A · Baseline and contracts

Angular started at `35c914fb6f291f70a26ccb4ec406e89175cd5b7a` (`foundation-frontend`) and Laravel at `ebf5b999722d67ef8478c842a8930b93a75b8bfa` (`foundation-auth-updates`), both clean. The approved visual reference was reviewed. The existing session, workspace, profile, public search and map remain the entry points. Laravel exposes seeker preferences and match explanations, requires confirmed catalog locations for preferences, and accepts an exact rental period only on recommendation requests.

The existing favorite control stored changes per component. Phase 15 needs a scoped, bounded status lookup to synchronize saved state across routes. Contact history currently exposes the authorized sender projection. Notification events provide a type and transition without resource identifiers.

## B · Seeker routes and onboarding

The shared account shell hosts `/account/seeker` and lazy child routes for preferences, recommendations, favorites and sent requests. The prior account favorites and requests URLs still resolve. Login restores recognized internal URLs when the current account has the required capabilities. The overview reads active preferences, notification count and three recent sent requests from Laravel. Onboarding offers a first preference and optional personal profile completion. Laravel owns the historical onboarding timestamp, while unusable catalog criteria are surfaced through the matching response.

| Path                                                                                                                                                           | Access                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `/account/seeker`, `/account/seeker/preferences`, `/account/seeker/preferences/new`, `/account/seeker/preferences/:id/edit`, `/account/seeker/recommendations` | Active verified marketplace account with seeker workspace access.        |
| `/account/seeker/favorites`                                                                                                                                    | Seeker workspace and favorites capability.                               |
| `/account/seeker/contact-requests`, `/account/seeker/contact-requests/:id`                                                                                     | Seeker workspace and contact-request capability.                         |
| `/account/profile`, `/account/security`, `/account/notifications`                                                                                              | Shared account routes with session and route-specific capability checks. |

## C · Preferences

The wizard uses typed reactive controls, server definitions and collapsible specification groups. It supports multiple desired locations, descendant browsing and exact decimal budget and area bounds. The user confirms type changes, and options common to the types can carry across. Preference edits send changed scalars and full replacements for edited collections. The default and active state come from Laravel after mutations. The configured server limit is surfaced through validation.

## D · Recommendations

The page uses server pagination and ranking. Rent budgets require the exact listing rental period for each request. The period is temporary request state. The API score is shown on recommendation cards, and the explanation lists matched, unmatched and unknown criteria with catalog labels. Without preferred criteria, the server returns 100 for listings that meet its eligibility rules.

## E · Favorites

The private status endpoint batches up to 50 identifiers and returns only the caller's saved IDs. A shared cache retains up to 200 statuses in memory. Confirmed mutations update all active controls and trigger list refresh. Account changes invalidate pending private requests. Unavailable favorites keep a neutral removable row.

## F · Sent contact requests

The contact dialog requires email-sharing consent. Duplicate and ambiguous submissions direct the seeker to their history. The sender API includes currently public listing titles and slugs and a status timeline on detail. The timeline returns status and timestamp fields. Private advertiser notes and actor data stay within authorized advertiser operations.

## G · Shared account features

The header displays the API unread count. The notification center localizes event types and transitions, then reconciles the badge after read operations. The profile and security screens use the shared authenticated session. The listing detail report action uses the existing report reasons and consent-free report API for verified accounts.

## H · Verification and release gates

| Check                                                                                        | Result                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`                                                                              | Passed. Initial bundle 377.74 kB, estimated transfer 101.13 kB.                                                                                                                                               |
| `npm test -- --watch=false`                                                                  | 45 tests passed across 7 files.                                                                                                                                                                               |
| `npm run lint` and `npm run format:check`                                                    | Passed.                                                                                                                                                                                                       |
| `npm audit`                                                                                  | Zero advisories reported.                                                                                                                                                                                     |
| `php -d extension=gd -d extension=exif vendor/bin/phpunit --filter FavoritesAndContactsTest` | 6 tests passed with 87 assertions.                                                                                                                                                                            |
| Full PHPUnit with the disposable PostgreSQL suite database                                   | 141 tests passed with 1,434 assertions.                                                                                                                                                                       |
| Full PHPUnit with SQLite                                                                     | 134 tests passed and 7 PostgreSQL-specific tests skipped, with 1,388 assertions.                                                                                                                              |
| Laravel Pint                                                                                 | Changed PHP files passed. Repository-wide check found existing violations in `MarketplaceNotificationRecipients.php`, `VerificationController.php`, `AdminPanelProvider.php` and `SeekerPreferencesTest.php`. |
| `composer audit --locked`                                                                    | Reported 58 advisories across 13 packages.                                                                                                                                                                    |
| `git diff --check`                                                                           | Passed in both repositories.                                                                                                                                                                                  |
| `node .review/phase-14-6/integration.cjs public`                                             | Passed sale, rent and combined search, all 14 governorates, descendants, URL filter history, public map, reviewed media and expired listing 404.                                                              |

Chrome ran against Angular and Laravel backed by a disposable PostgreSQL browser database. Browser records and mail stayed in the local test environment. The browser exercised signed email verification, profile persistence, preference creation and edit, default switching, deactivation and delete, a real score and unknown criterion, synchronized favorites, expired favorite removal, explicit email consent, duplicate contact and report submissions, sender history, notification read state and recovery after an interrupted recommendation request. The interruption used a browser transport abort followed by a live API retry.

`node .review/phase-15/integration.cjs` passed. Chrome checked ten screens in Arabic and English at 360, 390, 768, 1024, 1440 and 1920 px, with zero horizontal overflow in those checks. It also signed out while a favorite status request was pending and tested an owner-only account opening a seeker URL directly. Angular redirected to the forbidden screen and the API returned 403 for the owner. The Laravel regressions cover cross-account records and administrator isolation.

Two governorates were enabled for preference selection in the browser fixture. The catalog still requires explicit confirmation for production data and the recommendation period stays in request state. The dashboard displays active preferences and unread notifications. Favorites and contact history use simple pagination, so the dashboard omits their totals. Existing preference move-in dates and notes survive edits, with no editable controls for those optional fields.

Browser evidence is under `.review/phase-15/`, ignored by Git. It includes desktop and mobile dashboards, onboarding, the four wizard steps, editing and preference list, ranked recommendations and explanations, favorites, contact submission and history, notifications, profile, security and mobile navigation. The visual review uses the approved teal palette, account sidebar, shared typography, card borders and RTL spacing. The wizard adds a progression header and collapsible specification groups. The final visual approval remains open.
