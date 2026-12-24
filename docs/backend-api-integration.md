# Backend API integration

Local Laravel is `C:/laragon/www/aqar-syria-backend-main`, on `foundation-auth-updates` at `f3b7247b92b6acc80dbf00b74a15920f36e1ad78`. Frontend HEAD is `8e686bca80420178d185d20e5ba6656cb50dca63` with Phase 14 in the working tree. Backend Git status was clean before and after the read-only checks.

`PublicListingController`, `PublicListingResource`, `ListingImageResource`, `SearchListingsRequest`, `ListingSearch`, `PreferenceCriteria`, reference controllers/resources and the listings, search and reference OpenAPI documents govern the wire contract. The Angular proxy forwards the canonical listing collection, detail, map, approved media and catalog paths to Laravel, retaining the existing Sanctum settings.

The collection returns `data`, `links` and `meta` through Laravel simple pagination. No total or final page is promised. The public detail and summary use the same resource. It omits free-text descriptions, advertiser/contact data, public amenity and attribute values, room counts and verification indicators. Catalog definitions remain usable as filters. Frontend rendering does not invent these fields.

IDs use safe JS integers where Laravel emits JSON numbers and UUIDs where Laravel emits UUIDs. Values beyond `Number.MAX_SAFE_INTEGER` require a Laravel string-serialization contract before Angular can support them. Monetary prices retain decimal strings. Card and gallery media must match the exact relative route, listing slug, returned UUID and approved thumbnail/display variant.

The local Laravel location model casts public centers to decimal strings. Angular normalizes these validated approximate coordinates to finite numbers for Leaflet and discards malformed or out-of-viewport markers.

Live proxy checks returned 200 for six reference paths, listing pagination and map. Laravel returned 422 for a price without context and 404 for a missing listing and its media. The live listing and marker sets were empty, so positive detail/media and map scenarios use browser and unit fixtures. Phase 12 reported 53 Composer advisories across 11 affected packages, including 10 high severity. Independent backend remediation and audit remain pending.
