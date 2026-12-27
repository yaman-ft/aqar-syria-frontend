# Phase 15.1 frontend

## A · Baseline

The starting commit is `35c914fb6f291f70a26ccb4ec406e89175cd5b7a` with local Phase 15 changes. Chrome reproduced the owner redirect to `/account/owner`, the shared guest landing at the signed-in root, and Arabic replacing the in-memory English locale on reload. Baseline screenshots are in `.review/phase-15-1/`. The Laravel Phase 15.1 handoff documents private verification, the governorate catalog and additive map thumbnails.

## B–D · Routing, home and language

The public layout hosts separate lazy guest and authenticated home routes. Authenticated home resolves Sanctum state before making an access decision. Account workspaces keep their existing capabilities and `/dashboard` redirect. The organization dashboard is in active use. About Us is lazy-loaded and uses its own page metadata. AuthService remains authoritative for sessions and organization context.

The authenticated home composes the existing search, governorate carousel, seeker preference summary and recommendations. Owner and organization links follow the server capabilities, including when a user has several roles. Language changes check dirty profile and preference forms, persist the locale, attempt the profile preference update and reload the current URL. The locale service initializes the document direction on instantiation.

## E–G · Discovery, map and verification

The carousel uses the Syrian governorate catalog and stable codes for the existing licensed photos. The RTL arrows mirror logical scrolling. The price trigger uses the adjacent field typography and control tokens while keeping the accessible details disclosure for currency and range. Canonical search serialization remains shared.

The map keeps its existing bounds, stale-response cancellation, selection and screen-space clustering. Price markers now preserve the magnitude and decimal precision of the API amount. Existing desktop and mobile layouts remain in use.

Account Security separates document-based identity review from email verification. Multipart submissions use Sanctum and the receipt controls are driven by server state. Private downloads remain on the authorized Laravel endpoint. The current view reads the latest identity record from the first receipts page. The API has a status filter, but lacks a subject-type filter for accounts with more extensive organization or property history. Organization and property verification entry points require their respective management and property-selection flows.

## H · Evidence

The local screenshot paths and browser script are under `.review/phase-15-1/`. See the accompanying implementation report for checks and outstanding coverage.

The production build and 49 unit tests passed. ESLint, Prettier, `git diff --check` and npm audit were run. Chrome against the disposable Laravel environment verified guest root, seeker and owner homes, validated root navigation, one language reload with the current URL and session intact, dirty profile cancellation, logout, and a real HTTP 201 identity upload followed by pending status. The seeker home was checked at 360, 390, 768, 1024, 1440 and 1920 pixels in Arabic and English. The public browser regression verified all 14 governorates, sale and rent filters, map selection and viewport requests, and expired listing privacy.

Approval, rejection, organization and property verification workflows still need end-to-end frontend acceptance. No Laravel files were edited.
