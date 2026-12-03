import { AuthService } from '../../core/session/auth.service';
import { FriendshipService } from './friendship.service';
import { Friendship } from './friendship.model';
import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { catchError, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { ToastService } from 'src/app/shared/services/toast.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Injectable({
  providedIn: 'root',
})
export class FriendshipStateService {
  private readonly auth = inject(AuthService);
  private readonly friendshipService = inject(FriendshipService);
  private readonly toast = inject(ToastService);

  private readonly _uid = signal<string | null>(null);
  private readonly _friendships = signal<Friendship[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly uid = this._uid.asReadonly();
  readonly friendships = this._friendships.asReadonly();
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
    const uid = this.uid();
    if (!uid) return [];

    return this.acceptedFriends().map(fr =>
      fr.members[0] === uid ? fr.members[1] : fr.members[0],
    );
  });

  readonly friendsCount = computed(() => this.acceptedFriends().length);

  readonly incomingRequestsCount = computed(
    () => this.incomingRequests().length,
  );

  constructor() {
    this.init();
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
          this._error.set(null);
          this._loading.set(!!uid);
          if (!uid) return of<Friendship[]>([]);
          return this.friendshipService.watchFriendships(uid).pipe(
            catchError(err => {
              this._error.set(err.message);
              this.toast.show(
                `Failed to lo
                ad friendships: ${this._error()}`,
                'error',
              );
              return of<Friendship[]>([]);
            }),
            takeUntilDestroyed(this.destroyRef),
          );
        }),
      )
      .subscribe(friendships => {
        this._friendships.set(friendships);
        this._loading.set(false);
      });
  }
}
