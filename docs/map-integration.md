# Map integration

`/map` lazy imports Leaflet 1.9.4 ESM. The canvas emits constrained viewport bounds to the route page and starts at a wider zoom on narrow canvases. Search starts with the initial viewport, then uses **Search this area** by default. Users may enable automatic, debounced updates while moving the map. The list shares public URL filters. Map requests omit list pagination, cancel obsolete HTTP calls before the debounce delay, validate serialized bounds and disclose `meta.truncated`.

Price markers cluster by projected screen distance. Selecting a cluster zooms to its bounds or opens its grouped results when points overlap. A single marker links to the same selection as the results list. Price labels use DOM text, and the canvas offers reset, zoom and fit-results controls.

Development defaults to OpenStreetMap raster tiles with visible attribution and no prefetch. Production must supply a compliant HTTPS raster tile URL and provider attribution by setting trusted `marketplace-tile-url` and `marketplace-tile-attribution` meta tags in the deployed document. Put text or the provider's approved attribution markup in the latter. Keep these deployment-controlled fields outside user content. Without production configuration, the frame shows a tile-unavailable state alongside API markers and the accessible list.

Review provider terms, expected traffic and attribution before enabling production tiles. [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).
