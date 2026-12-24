# Phase 14 checkpoint

- 14A. Shared layout and tokens, responsive navigation and Arabic/English support.
- 14B. Homepage with an original architectural illustration, reference-backed search and category links.
- 14C. URL-backed list and advanced filters, generic typed attribute controls, contract-based pagination and reusable cards.
- 14D. Public detail, gallery, direct public media validation, expiry handling and similar listings.
- 14E. Leaflet map, client metadata, contract and Chrome tests. The baseline initial production payload was 494.15 kB raw and 115.45 kB estimated transfer. Phase 14 reduces this to approximately 299 kB raw and 80 kB estimated transfer. Leaflet is a separate lazy chunk of approximately 150 kB raw. Core Web Vitals were not measured.

Remaining acceptance constraints are the missing approved logo and original screens, no published listings for positive live integration, and pending SSR. PrimeUI requires valid entitlement to activate its retained preset. Production map tiles need a configured provider. See the other Phase 14 documents for the API, browser and deployment boundaries.
