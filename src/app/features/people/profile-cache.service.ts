import {
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { FriendshipStateService } from '../friendships/friendship-state.service';
import { ProfileCacheEntry } from '../presence/presence.model';
import { ProfileSummary } from './profile.model';
import { ProfilesService } from './profiles.service';

@Injectable({
  providedIn: 'root',
})
export class ProfileCacheService {
  private readonly profilesService = inject(ProfilesService);
  private readonly friendshipState = inject(FriendshipStateService);

  private readonly _entries = signal<ReadonlyMap<string, ProfileCacheEntry>>(
    new Map(),
  );
  private ownerUid: string | null = null;
  private generation = 0;

  readonly entries = this._entries.asReadonly();

  constructor() {
    effect(() => {
      const uid = this.friendshipState.uid();
      untracked(() => {
        if (uid === this.ownerUid) return;
        this.ownerUid = uid;
        this.generation++;
        this._entries.set(new Map());
      });
    });
  }

  profileOf(uid: string): ProfileSummary | null {
    const entry = this._entries().get(uid);
    return entry?.status === 'ready' ? entry.profile : null;
  }

  ensure(uids: Iterable<string>): void {
    for (const uid of uids) {
      const entry = this._entries().get(uid);
      if (!entry || entry.status === 'error') void this.load(uid);
    }
  }

  remember(profile: ProfileSummary): void {
    this.setEntry(profile.uid, { status: 'ready', profile });
  }

  private async load(uid: string): Promise<void> {
    const generation = this.generation;
    this.setEntry(uid, { status: 'loading' });

    try {
      const profile = await this.profilesService.getPublicProfile(uid);
      if (generation !== this.generation) return;
      this.setEntry(
        uid,
        profile
          ? {
              status: 'ready',
              profile: {
                uid,
                displayName: profile.displayName || 'Unknown user',
                profilePicture: profile.profilePicture || '',
              },
            }
          : { status: 'missing' },
      );
    } catch (error) {
      if (generation !== this.generation) return;
      console.warn('Profil betöltése sikertelen:', uid, error);
      this.setEntry(uid, { status: 'error' });
    }
  }

  private setEntry(uid: string, entry: ProfileCacheEntry): void {
    this._entries.update(current => {
      const next = new Map(current);
      next.set(uid, entry);
      return next;
    });
  }
}
