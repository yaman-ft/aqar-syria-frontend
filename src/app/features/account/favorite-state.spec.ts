import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { AccountMarketApi } from './account-market-api';
import { FavoriteState } from './favorite-state';

describe('Favorite state', () => {
  const user = signal<{ id: number } | null>(null);
  const pending = signal<null>(null);
  const favoriteStatus = vi.fn<(ids: readonly number[]) => Subject<readonly number[]>>();
  const setFavorite = vi.fn<(id: number, saved: boolean) => Subject<void>>();

  beforeEach(() => {
    user.set({ id: 1 });
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { user, pending } },
        { provide: AuthPermissions, useValue: { has: () => user() !== null } },
        { provide: AccountMarketApi, useValue: { favoriteStatus, setFavorite } },
        { provide: Feedback, useValue: { show: vi.fn() } },
      ],
    });
  });

  it('batches visible listings and shares their state across controls', async () => {
    const response = new Subject<readonly number[]>();
    favoriteStatus.mockReturnValue(response);
    const state = TestBed.inject(FavoriteState);
    state.lookup(10);
    state.lookup(11);
    state.lookup(10);
    await vi.waitFor(() => expect(favoriteStatus).toHaveBeenCalledExactlyOnceWith([10, 11]));
    response.next([11]);
    response.complete();
    expect(state.status(10)).toBe(false);
    expect(state.status(11)).toBe(true);
    const mutation = new Subject<void>();
    setFavorite.mockReturnValue(mutation);
    state.set(11, false);
    state.set(11, false);
    expect(setFavorite).toHaveBeenCalledExactlyOnceWith(11, false);
    expect(state.status(11)).toBe(true);
    mutation.next();
    mutation.complete();
    expect(state.status(11)).toBe(false);
  });

  it('clears private results and ignores a pending lookup after account changes', async () => {
    const response = new Subject<readonly number[]>();
    favoriteStatus.mockReturnValue(response);
    const state = TestBed.inject(FavoriteState);
    state.lookup(10);
    await vi.waitFor(() => expect(favoriteStatus).toHaveBeenCalledOnce());
    user.set(null);
    TestBed.tick();
    response.next([10]);
    response.complete();
    expect(state.status(10)).toBeNull();
    user.set({ id: 2 });
    TestBed.tick();
    expect(state.status(10)).toBeNull();
  });
});
