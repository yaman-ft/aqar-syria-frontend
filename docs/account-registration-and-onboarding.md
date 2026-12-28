# Account registration and organization onboarding

The signup page presents Property Seeker, Property Owner, and Real Estate Office / Company in Arabic and English. The first two use the same validated form. The company card explains that independent registration is unavailable and has a disabled radio.

| Action                                      | Verified Laravel contract                                                                                                                                              |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Register a personal account                 | `POST /api/v1/register` accepts `seeker` or `owner`. A successful 201 establishes the Sanctum session. Angular then reads `GET /api/v1/me`.                            |
| Verify email                                | `/auth/verify-email` provides resend and status refresh. Laravel validates the signed verification URL and returns the verified session on the next account read.      |
| Submit an existing organization application | `/account/organizations/apply` sends `POST /api/v1/organizations` for a verified marketplace account. The application type is `agency` or `developer`.                 |
| Review applications                         | `/account/organizations` reads the applicant's paginated `GET /api/v1/organization-applications`. Approval, rejection reason and submission time come from the server. |
| Apply again after rejection                 | The supported POST creates a new application from the same account. The rejected record remains in the history.                                                        |
| Open an approved organization               | Angular checks `organization_workspace` from the account response. The organization workspace restores or selects a server-authorized membership context.              |

The personal owner sidebar omits the application entry. The existing applications area remains reachable outside the personal owner workspace. The application form uses the public location catalog to select a governorate or its immediate child and sends the selected UUID as `location_id`. The office address and contact information are separate from the applicant's account. Organization decision notifications link to the application list, which revalidates the session on entry. The application status refresh action reloads both the account and application data. Existing memberships, invitations and developer applications continue to use Phase 17 routes.

The independent company journey requires a server-supported registration value and an authoritative applicant state that survives verification, reload and login. The frontend keeps the registration payload constrained to the current contract and uses the existing Sanctum cookie and XSRF flow. It stores neither application data nor authorization decisions in browser storage.
