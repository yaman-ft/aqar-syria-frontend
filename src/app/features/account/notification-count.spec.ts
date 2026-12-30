import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EMPTY, of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { AccountMarketApi } from './account-market-api';
import { NotificationCount } from './notification-count';
import { Router } from '@angular/router';

describe('Notification count', () => {
  it('uses the authoritative count and only toasts new incoming contact events', async () => {
    const account = signal({ id: 7 });
    const eligible = signal(true);
    const pending = signal(false);
    const entries = signal([
      {
        id: 10,
        type: 'contact',
        transition: 'created',
        created_at: '2026-12-30T00:00:00Z',
        read_at: null,
      },
    ]);
    const show = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: {
            user: () => account(),
            marketplaceEligible: () => eligible(),
            pending: () => pending(),
            context: () => null,
          },
        },
        {
          provide: AccountMarketApi,
          useValue: {
            unreadNotifications: () => of(4),
            notifications: () => of({ data: entries(), next_page_url: null }),
          },
        },
        { provide: Feedback, useValue: { show } },
        { provide: Router, useValue: { events: EMPTY } },
      ],
    });

    const count = TestBed.inject(NotificationCount);
    await vi.waitFor(() => expect(count.unread()).toBe(4));
    expect(show).not.toHaveBeenCalled();

    entries.set([
      ...entries(),
      {
        id: 11,
        type: 'contact',
        transition: 'created',
        created_at: '2026-12-30T00:01:00Z',
        read_at: null,
      },
    ]);
    count.reload();
    await vi.waitFor(() =>
      expect(show).toHaveBeenCalledWith('contactRequestReceived', 'info', 'notification:11'),
    );
    expect(count.unread()).toBe(4);
  });
});
