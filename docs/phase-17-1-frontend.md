# Phase 17.1 frontend checkpoint

Status **PARTIAL**. The personal owner navigation correction and existing application improvements are implemented. The independent public company signup is blocked by the backend contract.

## Contract audit

The local and remote `foundation-auth-updates` branch heads resolve to `d0275d022fe2a07cd581c570000179ec2bce1820`. The available Phase 17 backend working tree has no `docs/phase-17-1-backend.md` or `docs/account-onboarding-contract.md`. Both `docs/openapi-auth.json` and `AuthorizationRole::registrationMap()` restrict public signup to `seeker` and `owner`. The session resource has no company registration intent or company onboarding stage. Registration assigns the personal role mapped by the server, so submitting `owner` would create a personal owner.

The frontend root cause is the unconditional organization applications link in the shared verified-account sidebar, which placed the company application action in reach from the personal owner workspace. The owner route now omits that link. The existing verified-account application route, organization memberships and developer applications remain available.

Laravel accepts new applications for verified users and creates active organization administrator memberships only after approval. Rejection reasons are serialized in the applicant's list. The reviewed endpoints support new applications from the same account following rejection. They expose no edit or resubmission operation for the rejected record.

## Implemented

- Signup shows Arabic and English cards for seeker, owner and company. The company card is explicitly unavailable. The supported personal registration requests continue to establish a Sanctum session and use the existing email verification screen.
- The legacy application form distinguishes company email from personal email, uses the public reference catalog for office location, returns to application status after HTTP 201 and preserves the existing developer option.
- The status screen displays the applicant, organization, decision, submission date, relevant actions and server-provided reason. Opening the status from a notification revalidates the session. Refreshing status reloads account capabilities and application data. Workspace access still goes through the capability and membership checks.

## Verification

Production build, ESLint, Prettier, 64 unit tests, npm audit with zero vulnerabilities and `git diff --check` passed. The signup test covers the three localized cards, the disabled company option and both supported payloads through session restoration and verification routing.

Chrome exercised Angular and Laravel using the isolated PostgreSQL database `aqar_test_phase17_browser`. The real personal signup requests returned 201, established the cookie session and restored the verification page on reload. Laravel accepted a resend request and signed verification links, and the two accounts reached their respective workspaces. The owner sidebar omitted organization applications, and the organization workspace denied direct access before approval.

The existing application flow accepted a canonical office location UUID, restored pending status after reload, showed a Filament rejection and its reason, and linked the approval notification to the status screen. A Laravel queue worker delivered the notification. Opening its link refreshed capabilities, and the approved workspace restored the selected organization on reload. These checks used existing verified marketplace accounts and the implemented organization application API.

Browser evidence is kept outside production assets in `.review/phase-17-1/`.

| Screen                                         | File                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| Arabic mobile and English desktop registration | `registration-ar-mobile.png`, `registration-en-desktop.png`               |
| Email verification and corrected owner sidebar | `email-verification-owner.png`, `owner-sidebar.png`                       |
| Existing company application and pending state | `legacy-organization-application.png`, `application-pending.png`          |
| Filament review and rejected state             | `filament-approve.png`, `filament-reject.png`, `application-rejected.png` |
| Applicant notification and approved workspace  | `application-notification.png`, `approved-organization.png`               |

An existing developer administrator also signed in, selected the developer organization and retained the personal owner workspace link. See `existing-developer-workspace.png`.

## Remaining

The authoritative company account stage and supported registration input are needed before enabling company signup, post-verification company routing, company session restoration and independent lifecycle acceptance. The independent multi-step form and related company-specific browser and automated scenarios remain pending. The legacy form treats a new submission after rejection as a separate application. The repository branches and backend source were left intact.
