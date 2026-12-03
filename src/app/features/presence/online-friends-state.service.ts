import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';

import { retry, Subscription, throwError, timer } from 'rxjs';

import { FriendshipStateService } from '../friendships/friendship-state.service';

import { PresenceService } from './presence.service';
import {
  OnlineFriend,
  PresenceStatus,
  ProfileCacheEntry,
} from './presence.model';
import { ProfilesService } from '../people/profiles.service';
import { ToastService } from 'src/app/shared/services/toast.service';

@Injectable({
  providedIn: 'root',
})
export class OnlineFriendsStateService {
  private readonly friendshipState = inject(FriendshipStateService);
  private readonly presenceService = inject(PresenceService);
  private readonly profilesService = inject(ProfilesService);
  private readonly toast = inject(ToastService);

  private readonly _profileCache = signal<
    ReadonlyMap<string, ProfileCacheEntry>
  >(new Map());
  private readonly _ownerUid = signal<string | null>(null);
  private readonly _statuses = signal<ReadonlyMap<string, PresenceStatus>>(
    new Map(),
  );

  private readonly destroyRef = inject(DestroyRef);
  private readonly listeners = new Map<string, Subscription>();

  private profileGeneration = 0;

  readonly statuses = computed(() =>
    this._ownerUid() === this.friendshipState.uid()
      ? this._statuses()
      : new Map<string, PresenceStatus>(),
  );

  readonly onlineFriendUids = computed(() =>
    this.friendshipState
      .friendUids()
      .filter(uid => this.statuses().get(uid) === 'online'),
  );

  readonly onlineCount = computed(() => this.onlineFriendUids().length);
  readonly onlineFriends = computed(() => {
    const cache = this._profileCache();
    const friends: OnlineFriend[] = [];

    for (const uid of this.onlineFriendUids()) {
      const entry = cache.get(uid);
      if (entry?.status === 'ready') {
        friends.push(entry.profile);
      }
    }

    return friends;
  });

  readonly profilesLoading = computed(() => {
    const cache = this._profileCache();

    return this.onlineFriendUids().some(uid => {
      const entry = cache.get(uid);

      return !entry || entry.status === 'loading';
    });
  });

  constructor() {
    effect(() => {
      const uid = this.friendshipState.uid();
      const friendUids = this.friendshipState.friendUids();

      untracked(() => {
        this.syncListeners(uid, friendUids);
      });
    });

    effect(() => {
      const uid = this.friendshipState.uid();
      const ownerUid = this._ownerUid();
      const onlineUids = this.onlineFriendUids();

      if (!uid || uid !== ownerUid) return;

      untracked(() => {
        for (const friendUid of onlineUids) {
          if (!this._profileCache().has(friendUid)) {
            void this.loadProfile(friendUid);
          }
        }
      });
    });

    this.destroyRef.onDestroy(() => {
      this.clearListeners();
    });
  }

  private async loadProfile(uid: string): Promise<void> {
    if (this._profileCache().has(uid)) return;
    const generation = this.profileGeneration;
    const ownerUid = this._ownerUid();

    this.setProfileEntry(uid, { status: 'loading' });
    try {
      const profile = await this.profilesService.getPublicProfile(uid);
      if (
        generation !== this.profileGeneration ||
        ownerUid !== this.friendshipState.uid()
      ) {
        return;
      }
      if (!profile) {
        this.setProfileEntry(uid, { status: 'missing' });
        return;
      }
      this.setProfileEntry(uid, {
        status: 'ready',
        profile: {
          uid,
          displayName: profile.displayName || 'Unknown user',
          profilePicture: profile.profilePicture || '',
        },
      });
    } catch (error) {
      if (
        generation !== this.profileGeneration ||
        ownerUid !== this.friendshipState.uid()
      ) {
        return;
      }
      this.toast.show(`Failed to load profile: ${uid}, ${error}`, 'error');
      this.setProfileEntry(uid, { status: 'error' });
    }
  }

  private setProfileEntry(uid: string, entry: ProfileCacheEntry): void {
    this._profileCache.update(current => {
      const next = new Map(current);
      next.set(uid, entry);
      return next;
    });
  }

  private syncListeners(
    uid: string | null,
    friendUids: readonly string[],
  ): void {
    if (this._ownerUid() !== uid) {
      this.clearListeners();
      this._ownerUid.set(uid);
    }

    if (!uid) return;

    const wantedUids = new Set(friendUids);

    // Remove unnecessary listeners
    for (const [friendUid, subscription] of this.listeners) {
      if (!wantedUids.has(friendUid)) {
        subscription.unsubscribe();
        this.listeners.delete(friendUid);
        this.removeStatus(friendUid);
      }
    }

    // Create missing listeners
    for (const friendUid of wantedUids) {
      if (!this.listeners.has(friendUid)) {
        this.watchFriend(friendUid);
      }
    }
  }

  private watchFriend(uid: string): void {
    this.setStatus(uid, 'loading');

    const subscription = this.presenceService
      .watchOnline(uid)
      .pipe(
        retry({
          count: 3,
          resetOnSuccess: true,
          delay: (error, retryCount) => {
            this.setStatus(uid, 'unavailable');

            const code = String(error?.code ?? '');

            if (!/permission.denied/i.test(code)) {
              return throwError(() => error);
            }

            return timer(500 * 2 ** (retryCount - 1));
          },
        }),
      )
      .subscribe({
        next: online => {
          this.setStatus(uid, online ? 'online' : 'offline');
        },
        error: error => {
          console.warn('Presence listener failed:', uid, error);
          this.setStatus(uid, 'unavailable');
        },
      });

    this.listeners.set(uid, subscription);
  }

  private setStatus(uid: string, status: PresenceStatus): void {
    this._statuses.update(current => {
      if (current.get(uid) === status) return current;
      const next = new Map(current);
      next.set(uid, status);

      return next;
    });
  }

  private removeStatus(uid: string): void {
    this._statuses.update(current => {
      const next = new Map(current);
      next.delete(uid);

      return next;
    });
  }

  private clearListeners(): void {
    for (const subscription of this.listeners.values()) {
      subscription.unsubscribe();
    }

    this.listeners.clear();
    this._statuses.set(new Map());

    // Clear profile cache
    this.profileGeneration++;
    this._profileCache.set(new Map());
  }

  retryUnavailable(): void {
    const uid = this.friendshipState.uid();

    if (!uid || this._ownerUid() !== uid) return;

    for (const friendUid of this.friendshipState.friendUids()) {
      if (
        this._statuses().get(friendUid) === 'unavailable' &&
        this.listeners.get(friendUid)?.closed
      ) {
        this.listeners.delete(friendUid);
        this.watchFriend(friendUid);
      }
    }
  }
}
