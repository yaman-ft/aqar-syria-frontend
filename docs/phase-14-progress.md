# Phase 14 acceptance

The final pass started from clean frontend branch `foundation-frontend` at `c1624ab9a3db146fb38d54f3eacbd8ae1ef7dbe4`. Laravel `foundation-auth-updates` was verified locally and remotely at `f3b7247b92b6acc80dbf00b74a15920f36e1ad78`.

- The shared Arabic-first layout, English direction toggle, homepage, URL-driven search, public details and gallery, Leaflet map, login, signup and protected account shell were already implemented.
- The final pass improves mobile header spacing and focus targets. It bounds location catalog reads, preserves applied selections across location pages, guards price ordering and malformed operands, and cancels superseded map requests before the debounce delay. Listing details recheck availability on returning to the tab and periodically while visible. The existing gallery uses approved media and supports keyboard and touch.
- Visual and browser checks led to a wider initial mobile map viewport, wrapping header account links, removal of duplicated signup gutters, a stable gallery counter direction, consistent price and currency spacing, and toast bodies that pass clicks through to the underlying controls.
- The original five reference images were available in Downloads. The approved raster wordmark, icon, favicon and existing responsive hero images remain in use. Browser evidence is described in the [screen inventory](ui-ux-screen-inventory.md).
- Read-only development API probes and a disposable Laravel/SQLite fixture run are described in [backend integration](backend-api-integration.md). The [public detail contract proposal](public-listing-api-gap.md) is a separate backend prerequisite.

## Production gates

Client-side SEO and lazy Leaflet are available. Hybrid SSR, hydration, server-side listing status and a sitemap publication job remain deployment work. Raw production-preview HTML had no rendered heading and returned HTTP 200 for the expired detail route. Laravel returned 404 for the corresponding API route. Configure a production tile provider and address the current backend Composer advisories before release. The approved-detail projection is needed for rich public facts. Production acceptance also requires production-like data and a signed-link browser test with the deployed mail transport. Phase 15 development can proceed independently against explicit contracts and isolated test data.

## Checks

| Command or check                                  | Observed result                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm.cmd run build`                               | Passed. Initial bundle 321.08 kB raw and 86.95 kB estimated transfer, versus 321.62 and 87.08 kB at the start of acceptance. Leaflet remained a lazy chunk at 149.58 kB raw / 37.51 kB estimated transfer.                                                                                      |
| `npm.cmd test -- --watch=false`                   | Passed. 23 tests across 5 files.                                                                                                                                                                                                                                                                |
| `npm.cmd run lint` and `npm.cmd run format:check` | Passed.                                                                                                                                                                                                                                                                                         |
| `npm.cmd audit`                                   | Zero reported vulnerabilities.                                                                                                                                                                                                                                                                  |
| `git diff --check`                                | Passed.                                                                                                                                                                                                                                                                                         |
| Chrome smoke on ports 4215 and 4216               | Responsive matrix, positive public flow, account flow, and client SEO checks passed. See the [screen inventory](ui-ux-screen-inventory.md) and [integration details](backend-api-integration.md).                                                                                               |
| Local Chrome production-preview home navigation   | LCP 344 ms and CLS 0.010 at 390 px, and LCP 304 ms and CLS 0.009 at 1440 px. One location catalog request per navigation. Mobile and desktop selected the 900 px and 1600 px hero sources, respectively. These are single local lab samples. Field INP and Lighthouse scores were not measured. |

## Changed files

- Shared presentation in `src/styles/base.css`, `src/app/shared/toast-viewport.css` and `src/app/layouts/{account-layout.ts,market-header.css,market-header.html,public-layout.ts}`.
- Account templates in `src/app/features/auth/{login.component.html,signup.component.html}`.
- Marketplace in `src/app/features/public/`: listing card template, listing detail and gallery components/templates/styles, listings component/template, map view and canvas, marketplace API and models, search form/template, search state and `market.spec.ts`.
- Documentation in `PROJECT_CONTEXT.md` and `docs/`: backend integration, design system, frontend architecture, map integration, Phase 14 progress, public listing API gap, public marketplace, search and filters, and UI/UX screen inventory.
