import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { guestHomeGuard, memberHomeGuard } from './auth.guard';
import { AuthService } from './auth.service';

describe('marketplace home access', () => {
  function configure(kind: 'guest' | 'unverified' | 'forbidden' | 'verified') {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            refresh: () => of(kind === 'verified' || kind === 'unverified' ? { id: 1 } : null),
            user: () => ({ marketplace_capabilities: ['owner_workspace'] }),
            state: () => ({ kind }),
            marketplaceEligible: () => kind === 'verified',
          },
        },
      ],
    });
    const from = new ActivatedRouteSnapshot();
    const target = { url: '/home?tab=market' } as RouterStateSnapshot;
    return {
      member: () =>
        firstValueFrom(TestBed.runInInjectionContext(() => memberHomeGuard(from, target))),
      guest: () => firstValueFrom(TestBed.runInInjectionContext(() => guestHomeGuard())),
      router: TestBed.inject(Router),
    };
  }

  it('keeps the guest landing public and preserves a protected home return URL', async () => {
    const { guest, member, router } = configure('guest');
    expect(await guest()).toBe(true);
    const redirect = await member();
    expect(typeof redirect !== 'boolean' && router.serializeUrl(redirect)).toBe(
      '/auth/login?returnUrl=%2Fhome%3Ftab%3Dmarket',
    );
  });

  it('redirects an eligible user to their workspace', async () => {
    const { guest, member, router } = configure('verified');
    const redirect = await guest();
    expect(typeof redirect !== 'boolean' && router.serializeUrl(redirect)).toBe('/account/owner');
    expect(String(await member())).toBe('/account/owner');
  });

  it.each([
    ['unverified', '/auth/verify-email'],
    ['forbidden', '/forbidden'],
  ] as const)('blocks %s accounts from member home', async (kind, path) => {
    const { member, router } = configure(kind);
    const redirect = await member();
    expect(typeof redirect !== 'boolean' && router.serializeUrl(redirect)).toBe(path);
  });
});
