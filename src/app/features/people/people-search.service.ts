import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { catchError, debounceTime, from, map, of, switchMap } from 'rxjs';
import { ToastService } from 'src/app/shared/services/toast.service';
import { FriendshipStateService } from '../friendships/friendship-state.service';
import { ProfileCacheService } from './profile-cache.service';
import { ProfileSummary } from './profile.model';
import { ProfilesService } from './profiles.service';
import { toSearchName } from './search-name';

const MIN_QUERY_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;

interface SearchResponse {
  prefix: string;
  results: readonly ProfileSummary[];
}

const EMPTY_RESPONSE: SearchResponse = { prefix: '', results: [] };

@Injectable({
  providedIn: 'root',
})
export class PeopleSearchService {
  private readonly profilesService = inject(ProfilesService);
  private readonly friendshipState = inject(FriendshipStateService);
  private readonly profileCache = inject(ProfileCacheService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _term = signal('');
  private readonly _response = signal<SearchResponse>(EMPTY_RESPONSE);

  readonly term = this._term.asReadonly();
  readonly query = computed(() => toSearchName(this._term()));
  readonly hasQuery = computed(() => this.query().length >= MIN_QUERY_LENGTH);
  readonly searching = computed(
    () => this.hasQuery() && this._response().prefix !== this.query(),
  );

  readonly results = computed(() => {
    if (!this.hasQuery()) return [];
    const uid = this.friendshipState.uid();
    const blocked = this.friendshipState.blockedUids();

    return this._response().results.filter(
      profile => profile.uid !== uid && !blocked.has(profile.uid),
    );
  });

  constructor() {
    toObservable(this.query)
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        switchMap(prefix => {
          if (prefix.length < MIN_QUERY_LENGTH)
            return of<SearchResponse>({ prefix, results: [] });
          return from(this.profilesService.searchProfiles(prefix)).pipe(
            catchError(error => {
              console.warn('A keresés sikertelen:', error);
              void this.toast.show(
                this.translate.instant('friends.search.failed'),
                'error',
              );
              return of<ProfileSummary[]>([]);
            }),
            map((results): SearchResponse => ({ prefix, results })),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(response => {
        response.results.forEach(profile => this.profileCache.remember(profile));
        this._response.set(response);
      });

    effect(() => {
      this.friendshipState.uid();
      untracked(() => {
        this._term.set('');
        this._response.set(EMPTY_RESPONSE);
      });
    });
  }

  setTerm(term: string): void {
    this._term.set(term);
  }

  clear(): void {
    this._term.set('');
  }
}
