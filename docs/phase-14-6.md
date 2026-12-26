# Phase 14.6 checkpoint

## A · Audit

Frontend `586fe1cdb2c64be18bf35fe4c01579355052e090` and backend `4dd25c50694dfa887c9e932d70769cb9f31237cb` both contain working-tree changes from Phase 14.5. The approved collage was visually inspected at `src/app/design-references/approved-ui-ux.webp`. Public before screenshots are in `.review/phase-14-6/before/`.

The reference pairs a full-width architectural hero with a compact search and feature strip. The listing results and account sidebar sit on the inline start in Arabic. The map places results on the left in Arabic. The current catalog serves one governorate. Laravel filters active locations by country, type and parent, expands listing location filters through descendants, and already implements private `PATCH /api/v1/me`. Phone and bio are read-only under that update contract.

## B · Homepage

The search lives inside the architectural hero. Sale, rent, and unrestricted purpose use the canonical query codec. The feature strip links to the live map and marks tours and valuation as forthcoming. The carousel contains a local Wikimedia photograph for each of the 14 Syrian governorate codes. The seed retains recognized existing records and adds missing references with provisional labels.

## C and D · Listings and map

Listing cards emphasize the public title, location, price and approved media. The results page supports a grid and list view with an explicit count for the current page. The map and results preserve the same route state. Leaflet uses debounced bounds, grouped price markers, approved listing previews, and a mobile map/list switch. See [map integration](map-integration.md) for tile attribution and deployment configuration.

## E and F · Accounts

Laravel's current-user resource exposes advisory capabilities. The account shell uses them for workspace links. A verified account with an authorized organization starts at `/account/organization`, then owner and seeker are the fallback preferences for accounts with those capabilities. Multi-role users can navigate among eligible workspaces. Organization selection uses the existing session context and directory. Employees and developers see the role on their selected membership. Unverified users enter `/account/security`. The account security screen uses verification resend and the normal Laravel reset broker. Filament remains a Laravel interface with separate authorization checks.

The profile edits the exact existing `PATCH /api/v1/me` allowlist. It sends changed fields, uses server validation, and refreshes the session view using Laravel's updated resource. Profile residence and preferred settings are independent of marketplace filters. Email, phone and bio are display-only when present. Favorites, contact requests and notifications use the existing private endpoints.

Phase 15 seeker preference forms and recommendations, Phase 16 advertiser management, and Phase 17 organization tools remain future work. Public descriptions, richer property facts, advertiser claims and verified listings require an approved public projection as described in [the public API gap](public-listing-api-gap.md).

## G · Regression and visual evidence

The local branch heads matched their remote branch refs. No commits, merges or pushes were made. Browser runs used Chrome through Playwright, a dedicated Laravel server and PostgreSQL on loopback. All write scenarios used disposable fixtures and the Laravel array mailer.

| Check                                                       | Result                                                                                                                      |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Angular production build, ESLint, Prettier, diff whitespace | Passed                                                                                                                      |
| Angular unit tests                                          | 37 passed                                                                                                                   |
| Laravel on disposable PostgreSQL                            | 140 passed, 1,417 assertions                                                                                                |
| Laravel on in-memory SQLite                                 | 133 passed, 7 PostgreSQL-specific tests skipped, 1,371 assertions                                                           |
| Pint on the changed Phase 14.6 PHP files                    | Passed                                                                                                                      |
| Full Pint                                                   | Four existing violations in notification recipients, verification controller, Filament provider and seeker preference tests |
| npm audit                                                   | No advisories                                                                                                               |
| Composer audit                                              | 56 advisories across 13 locked packages                                                                                     |

Chrome verified sale, rent and unrestricted purposes, descendant inclusion, all 14 carousel links, price/type/governorate combinations, URL refresh and history, map selection and viewport updates, reviewed media and expired listing invisibility. It verified registration for both public account types, role-specific destinations, multi-role navigation, organization visibility, profile persistence and invalid data, favorites, contact requests, notification access, network recovery and logout. The phase kept the existing platform session and MFA checks. The browser rejected canonical administrator, mixed-role and suspended login fixtures. The PostgreSQL suite exercised panel authorization, employee assignment restrictions, CSRF routing, expiration and private data policies.

Screenshots are in `.review/phase-14-6/before/` and `.review/phase-14-6/after/`. The after matrix uses Arabic and English at 360, 390, 768, 1024, 1440 and 1920 px. The account screens use isolated identities. The before folder covers public screens and authentication at 390 and 1440 px, with some baseline captures during initial loading. The Phase 14.5 recovery folder contains earlier account and listing detail evidence. The owner still needs to approve the visual result.

The existing production database was left untouched. Reference data rollout requires running the existing idempotent seeder in the target environment. Production tile configuration, real outbound email delivery, a current census of deployed administrator affiliations and Composer dependency remediation remain deployment checks.
