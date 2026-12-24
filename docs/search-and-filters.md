# Search and filters

Browser query parameters are the search source of truth. Submit/reset, order and previous/next actions route through the same serialization. Typing in the draft form does not issue API calls. Changing filters resets the page and changing the property type clears incompatible attribute controls.

The active location hierarchy uses catalog UUIDs, repeated `location_ids[]` and a country filter. Amenities use repeated `amenity_ids[]`. Attributes send JSON in the `attributes` query parameter with `attribute_id`, `operator` and `value`. Catalog definitions select integer, decimal, boolean, text, date or catalog options. Numeric/date criteria support equality, lower and upper bounds, and inclusive ranges. Select criteria use exact option IDs and membership where supported.

Price ranges and price sorting require an offer type and currency. Rent comparisons also require the exact stored period. Laravel exposes a free-form rental-period string with no period catalog, so the filter uses exact text. Price comparison never converts currencies or rent units. The Angular list rebuilds previous/next requests from known, same-origin paths and uses the presence of Laravel pagination links to enable navigation.
