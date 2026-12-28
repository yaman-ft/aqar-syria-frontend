# Phase 17 frontend checkpoint

Angular starts at `a34d81c7d7583dde13eb3f92cf40fe06040090e6`, using Laravel `d0275d022fe2a07cd581c570000179ec2bce1820` plus its local Phase 17 read-only working tree.

| Reported behavior                        | Evidence and affected code                                                                                                                                                                  | Expected behavior and acceptance                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Private property pin disappears          | PropertyEditor only populates its pin in the map-click handler. Reloaded form coordinates and typed edits never update it.                                                                  | Render the validated form pair and test after reloading.                       |
| Public listing missing on map and detail | Backend handoff confirms older readers required a curated district center. The local backend can fall back to a confirmed city center. The frontend receives only authorized public fields. | Same public pair in bounds search and detail. Test with reviewed fixture data. |
| Contact approval, rejection and WhatsApp | Contact routes only create, list and read seeker email requests. Recipient mutations manage CRM status or notes.                                                                            | Keep working email contact path. Approval requires backend support.            |
| Notification badge                       | Guest unread-count endpoint returns 401 by design. Existing polling can drop a refresh while a read is in flight.                                                                           | Revalidate on explicit mutations, context changes and visibility.              |

## Implementation and verification

- The private marker now follows validated input, including API-reloaded values. The saved approximate preview and listing review use the authoritative associated property fields. Browser testing found the old detail viewport trigger could stay at Loading when its heading was visible and the placeholder was below the fold. Eligible details now load Leaflet on idle.
- Chrome and real Laravel used PostgreSQL aqar_test_phase17_browser. A disposable confirmed district without its own curated center returned 33.51, 36.29 in the detail and bounding-box responses. Both markers rendered, and the private latitude was absent. The listing approval was performed with the existing Laravel moderation action by a seeded platform administrator.
- A separate seeker session submitted the email request with explicit consent. The actual marketplace enqueue action, queue worker and owner session produced a direct notification link. Marking it read reduced the badge count. Unread count is authoritative, and its changes revalidate the feed.
- Chrome opened the company application UI, submitted the application, displayed review status, selected its approved context and saved organization profile changes. Direct child URLs rehydrate Laravel context. The approval fixture calls Laravel's actual organization review action.
- Local SMTP captured a real invitation sent by Laravel. The invited employee signed in from the fragment link without placing the token in the sign-in URL, accepted it, and opened the company context. The employee did not receive member administration links. Company member listing, organization verification upload and selection of the developer workspace completed in Chrome.
- Company property and listing records were created in the shared editors. Separate assignment requests returned 204, listing assignment history rendered, and the employee saw both assigned resources. An unrelated personal property read was denied. Removing both assignments denied the employee direct reads and removed the resources from the reloaded boards. Chrome submitted the company listing, approved it through the real Filament UI, created a contact request from a separate seeker session, and updated CRM status in the organization inbox. The personal inbox rejected the same organization request. The administrator and employee screenshots are in the local review folder.
- The listing and company overview passed horizontal overflow checks in Arabic and English at 360, 390, 768, 1024, 1440 and 1920 pixels. Local screenshots and scripts are in .review/phase-17/. Visual review used src/app/design-references/approved-ui-ux.webp and the existing design tokens.
- The Angular production build, ESLint, Prettier, 64 unit tests, npm audit (0 vulnerabilities) and git diff check passed. The Laravel handoff reports 59 Composer advisories in 13 packages. Backend sources were outside the edit scope.

## Related contracts and remaining work

- [Organization workspaces](organization-workspaces.md)
- [Contact request UI](contact-approval-ui.md)
- [Map location integration](map-location-integration.md)

Contact decisions, revocation, protected channel disclosure and WhatsApp depend on new backend contracts. Approval and rejection are distinct from CRM follow-up. Storing a user-picked public coordinate pair is not supported by the current write API. Infrastructure must configure curated public centers and the notification worker.

The general organization listing index aggregates records across memberships. Angular filters each received page to the current organization and preserves server pagination. An organization-scoped server index would avoid sparse pages and support scoped totals. Organization property and listing editing, media and renewal are pending. The deployment review and full assistive technology pass are pending. Phase readiness is PARTIAL.
