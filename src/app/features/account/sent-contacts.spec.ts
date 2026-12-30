import { describe, expect, it } from 'vitest';
import { approvedWhatsApp } from './sent-contacts';

describe('approved contact disclosure', () => {
  const contact = { channel: 'whatsapp', url: 'https://wa.me/963944123456' };

  it('only links the authorized WhatsApp destination when the request is approved', () => {
    expect(approvedWhatsApp('approved', contact)).toBe(contact.url);
    for (const decision of ['pending', 'rejected', 'revoked', null, undefined]) {
      expect(approvedWhatsApp(decision, contact)).toBeNull();
    }
  });

  it('rejects absent channels and arbitrary destinations', () => {
    expect(approvedWhatsApp('approved')).toBeNull();
    expect(approvedWhatsApp('approved', { ...contact, channel: 'email' })).toBeNull();
    expect(
      approvedWhatsApp('approved', { ...contact, url: 'https://wa.me.example/963944123456' }),
    ).toBeNull();
  });
});
