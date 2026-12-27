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
            refresh: () => of(null),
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

  it('redirects an eligible user to the authenticated home', async () => {
    const { guest, member, router } = configure('verified');
    const redirect = await guest();
    expect(typeof redirect !== 'boolean' && router.serializeUrl(redirect)).toBe('/home');
    expect(await member()).toBe(true);
  });

  it.each([
    ['unverified', '/account/security'],
    ['forbidden', '/forbidden'],
  ] as const)('blocks %s accounts from member home', async (kind, path) => {
    const { member, router } = configure(kind);
    const redirect = await member();
    expect(typeof redirect !== 'boolean' && router.serializeUrl(redirect)).toBe(path);
  });
});
