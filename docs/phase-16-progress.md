# Phase 16 checkpoints

| Milestone        | Implementation                                                                                                                                                                                                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A · Baseline     | Angular `41d5233a72c5231e62f823a12993951dc71581ef` on `foundation-frontend`. Laravel `115d9ca1a5dd3fcb16e4e38df56294c10e3477b6` on `foundation-auth-updates` in `C:/laragon/www/aqar-syria-backend-main`. The older Downloads checkout at `d6c18964428aaec5b199ba22c19cbff7660268f4` was excluded. |
| B · Workspace    | Existing workspace shell and capability guard, personal aggregate and recent records, recorded status distribution and responsive navigation.                                                                                                                                                      |
| C · Properties   | Personal property filters, legacy-compatible summary, typed wizard and edit form, catalog and map, server-confirmed availability.                                                                                                                                                                  |
| D · Media        | Multipart batch upload, previews, private gallery, cover, order, alternative text and deletion.                                                                                                                                                                                                    |
| E · Listings     | Commercial drafts, owner preview, explicit review submission, rejected draft correction and paginated history.                                                                                                                                                                                     |
| F · Lifecycle    | Effective expiration, renewal eligibility, pending renewal management, confirmed close, archive and soft delete.                                                                                                                                                                                   |
| G · Verification | Property-scoped applicant receipt and documents, existing multipart submission and Filament queue.                                                                                                                                                                                                 |
| H · Contacts     | Personal inbox, shared details, status and private notes, existing notification center and safe workspace links.                                                                                                                                                                                   |
| I · Acceptance   | Build, frontend and isolated PostgreSQL results are recorded below. Local browser artifacts live in `.review/phase-16/`.                                                                                                                                                                           |

Development requires the Phase 16 Laravel read API and the advertiser proxy. The reviewed baseline lacked both an efficient personal listing and renewal index and a subject-specific verification receipt. The read additions reuse current policies. Existing advertiser write endpoints still enforce their own permission checks and state transitions.

The repository already includes a gated PrimeNG configuration. The workspace uses the existing native control patterns and Tailwind without activating a theme or adding dependencies.

## Regression and release checks

The initial Angular production build and all 49 baseline unit tests passed. The Phase 16 frontend ran the production build, ESLint, Prettier, 58 unit tests and `npm audit`. The npm audit reported zero advisories.

The backend focused regression passed with 2 tests and 39 assertions. The full isolated PostgreSQL regression passed with 146 tests and 1,538 assertions using `php -d extension=gd -d extension=exif vendor/bin/phpunit`. The PostgreSQL driver and expected disposable database name were checked in Laravel and against its actual PDO connection before migrations. The first regression attempt inherited the browser fixture Sanctum configuration and returned authorization failures. The passing run used the PHPUnit configuration.

Pint passed on the changed PHP files. Repository-wide Pint reproduced three baseline formatting findings in `MarketplaceNotificationRecipients.php`, `VerificationController.php` and `SeekerPreferencesTest.php`. Both repositories passed `git diff --check`.

`composer audit --locked` still reports 58 advisories in 13 packages, including 12 high, 35 medium and 11 low. Packages with high advisories include Guzzle, Eloquent Power Joins, Laravel, OpenSpout, Symfony HttpFoundation, HttpKernel and Mime. These are existing locked dependencies and remain a release gate.

## Browser evidence

Chrome ran Angular on port 4306 and Laravel on port 8136 against the disposable PostgreSQL browser database. Owner and seeker registration used the signed verification link delivered through the test mail log. The browser exercised the owner dashboard, property wizard, descendant selection, private location, image batch upload, cover selection and reordering. The language switch respected an unsaved property edit. A separate Arabic mobile run followed an authorized deep link through sign-in, opened and dismissed the drawer with Escape, signed out, removed the protected view and verified an HTTP 401 on the private listing API. The account shell uses a single document redirect on sign-out.

The browser created and previewed a listing draft, submitted it, approved it through Filament and checked public visibility and the exact 360-hour window. A separate listing was rejected, corrected and resubmitted. The controlled stale timestamp fixture hid the expired listing. Renewal was requested and approved through Filament, and the next timestamps were also 360 hours apart.

The owner submitted property documents, downloaded the authorized attachment and confirmed the verified status after a Filament decision. The browser reproduced a development-proxy gap for `/api/v1/verifications/**`. The updated proxy delivered the Laravel attachment with `no-store`, `nosniff` and an attachment disposition.

A separate seeker used the public listing contact form. The owner changed the request status and added a private note. The seeker could neither read the private note from the sent receipt nor open the owner's listing API. The outbox and worker delivered approval, renewal and verification events to the shared notification center.

Desktop and mobile captures are in `.review/phase-16/`. The owner dashboard passed no-overflow assertions at 360, 390, 768, 1024, 1440 and 1920 pixels in Arabic RTL and English LTR. Representative captures were compared with the approved reference, including the logical sidebar and property-card layout. The browser journey resumed earlier fixtures when retesting defects and selector issues.
