# Phase 17.4 frontend — Milestones B and D

Status: Milestones B and D implemented; final workspace browser smoke acceptance completed.

## Completed

- `User` now consumes the backend `account_category` and `account_state` fields.
- Landing resolution is category-authoritative: seeker, owner, company, and employee accounts have separate destinations.
- Personal users no longer receive organization navigation links. Employee users receive only employee workspace links plus profile, notifications and security.
- Added `/account/employee` with assigned properties, assigned listings and contact-request navigation.
- Organization context guards redirect employees to `/account/employee` rather than a personal or company workspace.
- Replaced the old authenticated invitation response flow with a public invitation page that reads the secure fragment in memory, removes it from the URL, inspects the invitation, displays organization/email/expiry, and provides read-only email plus dedicated employee registration fields.
- Added accept/register and decline API calls using the backend employee invitation contract. Registration refreshes the Sanctum session and routes to email verification.
- Public registration remains exactly seeker, owner and company; no employee card was added.

## Milestone D geographic integration

- Reused the backend `LocationType` contract for all nine supported levels.
- Public search and seeker preferences browse through the imported hierarchy and stop at terminal `neighborhood`/`locality` records.
- Owner property location selection paginates large child result sets and allows only `city`/`district` references because those are the backend-supported public center types.
- The public map continues to use the existing privacy-preserving location resource and Leaflet integration.

## API handoff

- `POST /api/v1/employee-invitations/inspect`
- `POST /api/v1/employee-invitations/register`
- `POST /api/v1/employee-invitations/decline`

The frontend never sends organization IDs, roles or permissions during employee registration and does not persist invitation tokens in browser storage.

## Verification

- Angular tests: 14 files, 95 tests passed.
- `npm run build`: passed.
- `npm run lint`: passed.
- `npm run format:check`: passed.
- Chrome headless smoke acceptance: `/`, `/map`, and `/auth/signup` rendered successfully; `/map` exposed the search form and map component without a fatal render error.

## Remaining risks

- Employee detail/edit routes still reuse organization resource components and need capability-specific UI review.
- A real invitation email, email verification, membership suspension and stale-data browser scenario remain to be executed.
- An authenticated browser journey for employee invitation acceptance and owner property editing remains a deployment/operator check.
