# Public marketplace

The homepage sends its search form to the URL-backed results route. It renders active catalog links and calls the newest-first public listing collection. Empty data is shown as an empty state. Reusable cards use approved thumbnails and preserve currency and decimal precision.

Details use the same public resource as the list. The gallery supports thumbnail selection, keyboard arrows, touch swipe and a native enlarged-view dialog. Unavailable details are mapped from HTTP 404/410 or a verified expiry timestamp, including when the page is open. Visible details refresh once a minute and recheck when the tab becomes visible. Similar listings query the same offer type and property type. The original search query remains available through the detail breadcrumbs and browser history.

Property creation, favorites, contact, reports and personalized recommendations build on Phase 15–16 workflows. Current surfaces explain availability and do not simulate mutations. Phase 15 assumes the existing session and per-action backend policies, with explicit return-route validation if it introduces post-login redirects.
