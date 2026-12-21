import { AuthService } from '../../core/session/auth.service';
import { FriendshipService } from './friendship.service';
import { FriendRelation, Friendship } from './friendship.model';
import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import {
  catchError,
  combineLatest,
  distinctUntilChanged,
  map,
  of,
  switchMap,
} from 'rxjs';
import { ToastService } from 'src/app/shared/services/toast.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { ProfilesService } from '../people/profiles.service';

@Injectable({
  providedIn: 'root',
})
export class FriendshipStateService {
  private readonly auth = inject(AuthService);
  private readonly friendshipService = inject(FriendshipService);
  private readonly profilesService = inject(ProfilesService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  private readonly _uid = signal<string | null>(null);
  private readonly _friendships = signal<Friendship[]>([]);
  private readonly _blockedUids = signal<ReadonlySet<string>>(new Set());
  private readonly _busyUids = signal<ReadonlySet<string>>(new Set());
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly uid = this._uid.asReadonly();
  readonly friendships = this._friendships.asReadonly();
  readonly blockedUids = this._blockedUids.asReadonly();
  readonly busyUids = this._busyUids.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  readonly destroyRef = inject(DestroyRef);

  readonly acceptedFriends = computed(() =>
    this.friendships().filter(fr => fr.status === 'accepted'),
  );

  readonly incomingRequests = computed(() =>
    this.friendships().filter(
      friendship =>
        friendship.status === 'pending' &&
        friendship.requestedBy !== this.uid(),
    ),
  );

  readonly outgoingRequests = computed(() =>
    this.friendships().filter(
      fr => fr.status === 'pending' && fr.requestedBy === this.uid(),
    ),
  );

  readonly friendUids = computed(() => {
    if (!this.uid()) return [];
    return this.acceptedFriends().map(fr => this.otherMember(fr));
  });

  readonly relations = computed(() => {
    const uid = this.uid();
    const relations = new Map<string, FriendRelation>();
    if (!uid) return relations;

    for (const friendship of this.friendships()) {
      relations.set(
        this.otherMember(friendship),
        friendship.status === 'accepted'
          ? 'friend'
          : friendship.requestedBy === uid
            ? 'outgoing'
            : 'incoming',
      );
    }

    return relations;
  });

  readonly friendsCount = computed(() => this.acceptedFriends().length);

  readonly incomingRequestsCount = computed(
    () => this.incomingRequests().length,
  );

  constructor() {
    this.init();
  }

  otherMember(friendship: Friendship): string {
    return friendship.members[0] === this.uid()
      ? friendship.members[1]
      : friendship.members[0];
  }

  sendRequest(friendUid: string): Promise<boolean> {
    const uid = this.uid();
    if (
      !uid ||
      friendUid === uid ||
      this.relations().has(friendUid) ||
      this.blockedUids().has(friendUid)
    )
      return Promise.resolve(false);

    return this.run(
      friendUid,
      () => this.friendshipService.sendRequest(uid, friendUid),
      'friends.toast.requestSent',
      'friends.toast.requestFailed',
    );
  }

  accept(friendship: Friendship): Promise<boolean> {
    return this.run(
      this.otherMember(friendship),
      () => this.friendshipService.acceptRequest(friendship.id),
      'friends.toast.accepted',
    );
  }

  decline(friendship: Friendship): Promise<boolean> {
    return this.run(
      this.otherMember(friendship),
      () => this.friendshipService.removeFriendShip(friendship.id),
      'friends.toast.declined',
    );
  }

  cancel(friendship: Friendship): Promise<boolean> {
    return this.run(
      this.otherMember(friendship),
      () => this.friendshipService.removeFriendShip(friendship.id),
      'friends.toast.cancelled',
    );
  }

  remove(friendship: Friendship): Promise<boolean> {
    return this.run(
      this.otherMember(friendship),
      () => this.friendshipService.removeFriendShip(friendship.id),
      'friends.toast.removed',
    );
  }

  block(friendUid: string): Promise<boolean> {
    if (!this.uid() || friendUid === this.uid()) return Promise.resolve(false);

    return this.run(
      friendUid,
      () => this.friendshipService.blockUser(friendUid),
      'friends.toast.blocked',
    );
  }

  private async run(
    otherUid: string,
    action: () => Promise<unknown>,
    successKey: string,
    errorKey = 'friends.toast.actionFailed',
  ): Promise<boolean> {
    if (this._busyUids().has(otherUid)) return false;

    this.setBusy(otherUid, true);
    try {
      await action();
      void this.toast.show(this.translate.instant(successKey), 'success');
      return true;
    } catch (error) {
      console.warn('Az ismerősművelet sikertelen:', error);
      void this.toast.show(this.translate.instant(errorKey), 'error');
      return false;
    } finally {
      this.setBusy(otherUid, false);
    }
  }

  private setBusy(otherUid: string, busy: boolean): void {
    this._busyUids.update(current => {
      if (current.has(otherUid) === busy) return current;
      const next = new Set(current);
      if (busy) next.add(otherUid);
      else next.delete(otherUid);
      return next;
    });
  }

  private init(): void {
    this.auth
      .isLoggedIn()
      .pipe(
        map(user => (user?.emailVerified ? user.uid : null)),
        distinctUntilChanged(),
        switchMap(uid => {
          this._uid.set(uid);
          this._friendships.set([]);
          this._blockedUids.set(new Set());
          this._busyUids.set(new Set());
          this._error.set(null);
          this._loading.set(!!uid);
          if (!uid) return of<[Friendship[], string[]]>([[], []]);
          return combineLatest([
            this.friendshipService.watchFriendships(uid).pipe(
              catchError(err => {
                this._error.set(err.message);
                void this.toast.show(
                  this.translate.instant('friends.toast.loadFailed'),
                  'error',
                );
                return of<Friendship[]>([]);
              }),
            ),
            this.profilesService
              .watchBlockedPeople(uid)
              .pipe(catchError(() => of<string[]>([]))),
          ]);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(([friendships, blockedUids]) => {
        this._friendships.set(friendships);
        this._blockedUids.set(new Set(blockedUids));
        this._loading.set(false);
      });
  }
}
