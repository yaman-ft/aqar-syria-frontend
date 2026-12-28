# Contact request UI

The current Laravel contract accepts email and requires explicit consent to disclose the seeker's email. The request starts from the listing. Angular prevents repeated clicks during submission, gives confirmation and a link to sent requests, and disables sending another request for the same listing in that component session. The database enforces open-request uniqueness across sessions.

Recipient details, notes and CRM statuses are available through existing authorized flows. Personal and organization inboxes use their distinct API scopes. Organization detail verifies that the response belongs to the currently selected organization before displaying it. CRM statuses track follow-up. The Phase 17 backend handoff marks consent-based decisions, authorized contact disclosure, revocation and WhatsApp as pending. The UI leaves these actions unavailable.

The unread badge uses the user's authoritative endpoint. It polls every 45 seconds in visible tabs and revalidates on navigation, focus, context changes and explicit mark-read actions. It clears with authentication loss and ignores responses from an older account or context. The existing outbox must be scheduled and the marketplace worker must be running to deliver events.

[Phase 17 checkpoint](phase-17-frontend.md)
