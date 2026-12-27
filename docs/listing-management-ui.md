# Listing management UI

The listing editor selects an existing authorized personal property. The form holds commercial details, including exact decimal price, currency, purpose, optional rental term, negotiability and advertiser relationship. Creation saves a draft. An explicit confirmation submits it for moderation. An edit of a rejected listing returns it to draft and allows a separate resubmission.

The preview shows live commercial draft data and the current property gallery for drafts. After review submission it uses the stored image selection, with public thumbnail routes only while the listing is eligible. A corrected draft shows its current gallery before the next submission. The management preview stays behind a capability and ownership check. Listing history paginates status, price, review and renewal records. It displays the authorized decision reason and omits reviewer identities and internal notes.

The public period starts after approval and lasts 360 hours. Angular compares the backend expiration timestamp to the current UTC instant and formats dates in the active locale. Laravel's public eligibility also checks advertiser, currency and availability. The countdown is informational and refreshes locally each minute. A refresh button loads authoritative state.

Expired eligible listings can request renewal. A pending request disables the action in the UI and Laravel transactionally rejects duplicates. Renewal approval starts a new 360-hour period. The dedicated list paginates requests and displays rejection reasons when supplied. Close and archive use Laravel's reason-required actions, and deletion uses its soft-delete path. These actions preserve the separate property.
