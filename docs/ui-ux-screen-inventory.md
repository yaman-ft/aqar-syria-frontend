# Screen inventory

| Route             | Screen                                                                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `/`               | Architectural hero, catalog search, categories, newest listings, locations, how-to and advertiser entry                      |
| `/listings`       | Responsive listing grid, applied filters, desktop sidebar, mobile filter dialog, ordering and simple pagination              |
| `/listings/:slug` | Approved-media gallery, facts, public approximate location when supplied, similar listings, unavailable interaction guidance |
| `/map`            | Approximate Leaflet markers, filter state, limit notice and accessible results                                               |
| `/auth/login`     | Existing Sanctum sign-in in its own shell                                                                                    |
| `/auth/signup`    | Existing seeker/owner registration and sign-in handoff                                                                       |
| `/dashboard`      | Existing protected account shell                                                                                             |

The supplied dashboard, design system, Damascus search, apartment details and marketplace images were reviewed from Downloads. The shared wordmark comes from the marketplace reference. Earlier screenshots are in `.review/reference-refresh/` and `.review/phase-14/`. Final acceptance screenshots are in `.review/final-acceptance/`. These paths are excluded from Git. The final browser used the isolated Laravel backend for positive listing and map data.

Chrome 159 covered the home, listings, details, map, login, signup and dashboard in Arabic RTL and English LTR at 360, 390, 768, 1024 and 1440 px. The smoke test checked horizontal overflow, the mobile menu and filter drawer, focus restoration, URL history, pagination, gallery keyboard and synthetic touch navigation, listing visibility and selection from the map results list. Raster tile coverage varied between zero and one loaded tile at the smoke checkpoint. Map controls, attribution and the results list remained available. The account shell matrix used a mock unverified session, and the real Sanctum browser flow also passed independently. Full accessibility compliance and production tile service remain unverified.
