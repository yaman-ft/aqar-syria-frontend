# Search and filters

The amenity picker supports searching active reference options and removing one or all selections. Listing and map search retain the selected IDs in the URL.

Browser query parameters are the search source of truth. Submit/reset, order and previous/next actions route through the same serialization. Typing in the draft form does not issue API calls. Changing filters resets the page and changing the property type clears incompatible attribute controls.

The active location hierarchy uses catalog UUIDs, repeated `location_ids[]` and a country filter. Amenities use repeated `amenity_ids[]`. Attributes send JSON in the `attributes` query parameter with `attribute_id`, `operator` and `value`. Catalog definitions select integer, decimal, boolean, text, date or catalog options. Numeric/date criteria support equality, lower and upper bounds, and inclusive ranges. Select criteria use exact option IDs and membership where supported.

The homepage and carousel resolve Syria by the catalog code `SY` and load active governorates with `country_id` and `type=governorate`. The browser retains the selected parent in the `governorate` query key. The listing and map APIs receive the effective UUID in `location_ids[]`, using the more specific locations when selected. Laravel expands those IDs to eligible descendants. The advanced picker paginates through children with `parent_id` and clears narrower choices when a different governorate is selected. Older URL links using `location_id` or `location_ids[]` still work. The reference contract has no exact-ID label lookup for out-of-page selections.

Price ranges and price sorting require an offer type and currency. Rent comparisons also require the exact stored period. Laravel exposes a free-form rental-period string with no period catalog, so the filter uses exact text. Price comparison never converts currencies or rent units. The Angular list rebuilds previous/next requests from known, same-origin paths and uses the presence of Laravel pagination links to enable navigation.
