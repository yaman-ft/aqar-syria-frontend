# Personal owner workspace

The Angular feature is lazy-loaded under `/account/owner`. The existing account workspace checks the active, verified session and the backend-provided `owner_workspace` capability. The shell keeps the existing seeker and organization destinations for eligible multi-role accounts. Laravel serves Filament directly.

| Route relative to `/account/owner`                                                           | Purpose                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                                                          | Property count, eligible publication count, pending review, effective expiry, pending renewal and new contacts. It includes recent listing updates and attention items with a bounded query. |
| `/properties`, `/properties/new`, `/properties/:id`, `/properties/:id/edit`                  | Personal property collection and editor. Filters cover type, governorate and availability.                                                                                                   |
| `/properties/:id/media`                                                                      | Authorized gallery and image editing.                                                                                                                                                        |
| `/verification`, `/properties/:id/verification`                                              | Property selection and applicant verification.                                                                                                                                               |
| `/listings`, `/listings/new`, `/listings/:id`, `/listings/:id/edit`, `/listings/:id/history` | Listing drafts, preview and lifecycle history.                                                                                                                                               |
| `/renewals`                                                                                  | Paginated personal renewal requests with decision and expiration information.                                                                                                                |
| `/contact-requests`, `/contact-requests/:id`                                                 | Paginated personal inbox, contact details, status history and notes.                                                                                                                         |

The sidebar links to the shared profile, notification and security routes. The notification feed includes a contact request ID for a personal creation notification addressed to its current personal recipient. The link opens that authorized inbox record. Other workspace notifications use collection links where available. Opening a resource or refreshing it reads current backend state.

The Angular feature keeps private state in component memory. Destroying the owner shell tears down protected views and their subscriptions. The gallery clears and revokes temporary object URLs. Mutations use relative URLs and Angular XSRF support. Server pagination uses boolean next-page availability and never navigates to a server-provided URL.

The inbox uses personal recipient scoping before returning shared contact details or notes. The existing advertiser domain handles changes from new to contacted or closed and from contacted to closed. A note uses the existing create-only endpoint. The browser does not persist the message, shared address or private note.

See [property editor](property-editor.md) and [listing management UI](listing-management-ui.md).
