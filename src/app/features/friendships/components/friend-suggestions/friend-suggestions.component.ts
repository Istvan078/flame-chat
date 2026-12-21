import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { PersonRowComponent } from 'src/app/features/people/components/person-row/person-row.component';
import { IonicModule } from 'src/app/shared/ionic.module';
import { FriendSuggestionsStateService } from '../../friend-suggestions-state.service';
import { FriendshipStateService } from '../../friendship-state.service';
import { DividerComponent } from 'src/app/shared/components/divider/divider.component';

@Component({
  selector: 'app-friend-suggestions',
  imports: [IonicModule, TranslateModule, PersonRowComponent, DividerComponent],
  templateUrl: './friend-suggestions.component.html',
  styleUrl: './friend-suggestions.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendSuggestionsComponent {
  readonly state = inject(FriendSuggestionsStateService);
  readonly friendshipState = inject(FriendshipStateService);

  readonly showAll = signal(false);

  readonly visibleSuggestions = computed(() =>
    this.showAll() ? this.state.suggestions() : this.state.topSuggestions(),
  );

  readonly canShowAll = computed(
    () => this.state.suggestions().length > this.state.topSuggestions().length,
  );

  toggleShowAll(): void {
    this.showAll.update(value => !value);
  }

  isBusy(uid: string): boolean {
    return this.friendshipState.busyUids().has(uid);
  }
}
