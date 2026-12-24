# Marketplace design system

The shared palette uses teal `#0F766E`, hover `#115E59`, active `#134E4A`, accent `#14B8A6`, background `#F8FAFC`, white surfaces, slate text and `#E2E8F0` borders. Tajawal and Inter are bundled locally. Font and PrimeIcons notices are distributed in `/licenses/`.

`src/styles/tokens.css` owns the 1280px content width, 16–40px gutters, section spacing, 14px cards, 46px controls, elevation, focus, motion and header layering. `base.css` contains the shared CSS components in Tailwind layers. Feature layouts use scoped CSS, logical directions and responsive grids. PrimeIcons uses one local WOFF2 and the glyph mappings used in templates.

PrimeNG 22.1.6 requires a PrimeUI license. The browser displayed its license notice with the original Phase 13 initialization. Phase 14 uses accessible native controls, including the sign-in submit button. The compatible package version and Aura preset remain available via `provideLicensedMarketplacePrime(license)` in `src/app/core/marketplace-prime.ts`. Activate through Angular's provider list after obtaining a valid license. The provider keeps PrimeUI verification and uses the `theme, base, primeng, components, utilities` layer order.

The supplied marketplace reference contains the AqarSyriaNL wordmark. `public/aqarsyrianl-wordmark.png` extracts that artwork for the shared header, footer and login page, and `public/aqarsyrianl-icon.png` uses its symbol for the browser tab. The original source is the supplied raster design, so a vector brand asset would be needed for larger reproductions.

The five references guide the centered homepage, card hierarchy, map/results split, branded sign-in and account surfaces. Their example statistics, ratings and future feature actions are visual content. Marketplace data comes from Laravel.

The responsive hero images are `public/market-architecture-900.jpg` and `public/market-architecture-1600.jpg`. They depict fictional architecture and are never listing media. They were created with the built-in ImageGen tool and encoded as two local JPEG widths. Prompt used:

> Use case: photorealistic-natural. Homepage architectural editorial image for a Syrian property marketplace. Wide panoramic street-level photograph of a contemporary Syrian residential building of warm pale limestone, restrained arched openings, black metal balconies, an olive tree and honest stone textures, on a quiet residential corner. Late afternoon natural sunlight, real estate editorial quality, balanced dark foliage and warm ivory, composition suitable for panoramic cropping, main subject left of center. No people, text, logo, or watermark. Fictional illustrative architecture.
