# Screen inventory

| Route             | Screen                                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `/`               | Architectural hero, catalog search, categories, newest listings, locations, how-to and advertiser entry                      |
| `/listings`       | Responsive listing grid, applied filters, desktop sidebar, mobile filter dialog, ordering and simple pagination              |
| `/listings/:slug` | Approved-media gallery, facts, public approximate location when supplied, similar listings, unavailable interaction guidance |
| `/map`            | Approximate Leaflet markers, filter state, limit notice and accessible results                                               |
| `/auth/login`     | Existing Sanctum sign-in in its own shell                                                                                    |
| `/dashboard`      | Existing protected account shell                                                                                             |

The supplied dashboard, design system, Damascus search, apartment details and marketplace images are visual references. The shared wordmark comes from the marketplace reference. Updated screenshots live under `.review/reference-refresh/`, alongside the earlier review in `.review/phase-14/`. Both directories are excluded from Git. Live Laravel serves the homepage catalogs. The browser review intercepts authentication, verification and map fixtures, so it does not send an actual email or sign in with a real account.

Chrome exercised Arabic RTL and English LTR, viewports at 360, 390, 768, 1024 and 1440 px, keyboard gallery navigation, mobile menus, filter dialog dismissal and list/detail navigation. This is a focused visual and keyboard review. Full accessibility compliance and design parity are outside the evidence.
