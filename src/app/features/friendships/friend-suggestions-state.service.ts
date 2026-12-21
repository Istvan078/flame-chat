import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';
import { FriendshipStateService } from './friendship-state.service';
import { FriendshipService } from './friendship.service';
import { FriendSuggestion } from './friendship.model';

const HOME_SUGGESTIONS_COUNT = 5;

const isValidSuggestion = (item: unknown): item is FriendSuggestion =>
  typeof (item as FriendSuggestion)?.uid === 'string' &&
  typeof (item as FriendSuggestion)?.mutualCount === 'number';

@Injectable({
  providedIn: 'root',
})
export class FriendSuggestionsStateService {
  private readonly friendshipState = inject(FriendshipStateService);
  private readonly friendshipService = inject(FriendshipService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _items = signal<readonly FriendSuggestion[]>([]);
  private readonly _loading = signal(false);

  readonly loading = this._loading.asReadonly();

  readonly suggestions = computed(() => {
    const uid = this.friendshipState.uid();
    const relations = this.friendshipState.relations();
    const blocked = this.friendshipState.blockedUids();

    return this._items().filter(
      item =>
        item.uid !== uid && !relations.has(item.uid) && !blocked.has(item.uid),
    );
  });

  readonly topSuggestions = computed(() =>
    this.suggestions().slice(0, HOME_SUGGESTIONS_COUNT),
  );

  constructor() {
    toObservable(this.friendshipState.uid)
      .pipe(
        switchMap(uid => {
          this._items.set([]);
          this._loading.set(!!uid);
          if (!uid) return of(undefined);
          return this.friendshipService
            .watchSuggestions(uid)
            .pipe(catchError(() => of(undefined)));
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(data => {
        const items = Array.isArray(data?.items) ? data.items : [];
        this._items.set(items.filter(isValidSuggestion));
        this._loading.set(false);
      });
  }
}
