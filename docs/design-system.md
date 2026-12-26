# Marketplace design system

The shared palette uses teal `#0F766E`, hover `#115E59`, active `#134E4A`, accent `#14B8A6`, background `#F8FAFC`, white surfaces, slate text and `#E2E8F0` borders. Tajawal and Inter are bundled locally. Font and PrimeIcons notices are distributed in `/licenses/`.

`src/styles/tokens.css` owns the 1280px content width, 16–40px gutters, section spacing, 14px cards, 46px controls, elevation, focus, motion and header layering. `base.css` contains the shared CSS components in Tailwind layers. Feature layouts use scoped CSS, logical directions and responsive grids. PrimeIcons uses one local WOFF2 and the glyph mappings used in templates.

The installed PrimeNG 22.1.6 package points to its PrimeUI license terms and requires a valid key for use. The browser displayed the notice during the Phase 13 initialization. Phase 14 uses native controls and keeps the Aura provider out of the application's provider list. Long term, continue with native controls. If the project needs PrimeUI components, verify Community eligibility or an existing Commercial entitlement against the official terms before activating `provideLicensedMarketplacePrime(license)`. The provider keeps verification and the `theme, base, primeng, components, utilities` cascade layer order. [PrimeNG configuration](https://primeng.dev/configuration), [PrimeUI Community terms](https://primeui.dev/licenses/community) and [PrimeUI Commercial terms](https://primeui.dev/licenses/commercial).

The supplied marketplace reference contains the AqarSyriaNL wordmark. `public/aqarsyrianl-wordmark.png` extracts that artwork for the shared header, footer and login page, and `public/aqarsyrianl-icon.png` uses its symbol for the browser tab. The original source is the supplied raster design, so a vector brand asset would be needed for larger reproductions.

The five references guide the centered homepage, card hierarchy, map/results split, branded sign-in and account surfaces. Their example statistics, ratings and future feature actions are visual content. Marketplace data comes from Laravel.

The approved Phase 14.6 collage is `src/app/design-references/approved-ui-ux.webp`. The homepage composes the architectural hero, purpose tabs, price disclosure, feature strip, latest listings and governorate carousel as independent Angular components. Governorate images are local and map to stable catalog codes. [Image credits and licenses](../public/licenses/governorate-photographs.md).

The responsive hero images are `public/market-architecture-900.jpg` and `public/market-architecture-1600.jpg`. They depict fictional architecture and are never listing media. They were created with the built-in ImageGen tool and encoded as two local JPEG widths. Prompt used:

> Use case: photorealistic-natural. Homepage architectural editorial image for a Syrian property marketplace. Wide panoramic street-level photograph of a contemporary Syrian residential building of warm pale limestone, restrained arched openings, black metal balconies, an olive tree and honest stone textures, on a quiet residential corner. Late afternoon natural sunlight, real estate editorial quality, balanced dark foliage and warm ivory, composition suitable for panoramic cropping, main subject left of center. No people, text, logo, or watermark. Fictional illustrative architecture.
