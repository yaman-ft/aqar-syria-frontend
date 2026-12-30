# Phase 17.5 — Contact request notifications and frontend action feedback

The frontend reuses the existing relative Sanctum API, marketplace outbox contract and shared `Feedback`/toast viewport. It does not store tokens, contact values or notification payloads in browser storage.

## Implemented

- Contact submission refreshes the sent-request state and authoritative unread count after the successful API response.
- Owner, company-admin and authorized employee decision actions show localized success feedback; shared owner mutations show localized error feedback.
- Notification polling reads the authoritative unread count and notification page, uses an in-memory high-water mark, avoids overlapping requests, pauses while hidden and does not replay old events on login.
- Incoming contact events show one informational toast per notification ID and refresh seeker/advertiser contact collections.
- The navbar bell includes a compact dropdown, actual unread count, `99+` cap, read-state controls and links to the authorized request destination.

## Contract consumed

`GET /api/v1/me/notifications` returns the existing notification fields plus optional authorized contact fields:

- `contact_request_id`
- `listing_id`
- `listing_title`
- `authorized_destination`

The frontend uses only these safe identifiers and never receives protected email or WhatsApp values through notification payloads.
