# Map location integration

The property owns location data. The editor sends the UUID for a public reference location, private coordinate decimal strings and explicit location visibility. The private marker derives from validated form controls, including typed and reloaded values. The public preview renders the saved API response only when it matches the unchanged location controls. Review of the listing uses the associated property response.

The current API derives the public point from a curated city or district center. The locally implemented Laravel fallback permits a confirmed district to use its confirmed parent city center when the district has none. Public visibility must be explicitly selected. Private, unconfirmed, missing and indistinguishable points are suppressed by Laravel. The write contract accepts no independently selected public coordinate pair.

Both public endpoints use the same decimal string pair. The map passes north/south as latitude and east/west as longitude. Listing details load the map on browser idle, including when a viewport trigger would remain below the fold. Leaflet invalidates size after resize, updates the view when an authorized center changes, and tears down its map on exit. It retains tile attribution. Neither reader substitutes a private point.

[Phase 17 checkpoint](phase-17-frontend.md)
