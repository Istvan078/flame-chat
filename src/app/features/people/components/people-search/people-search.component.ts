import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { FriendshipStateService } from 'src/app/features/friendships/friendship-state.service';
import { FriendRelation } from 'src/app/features/friendships/friendship.model';
import { IonicModule } from 'src/app/shared/ionic.module';
import { PeopleSearchService } from '../../people-search.service';
import { PersonRowComponent } from '../person-row/person-row.component';

@Component({
  selector: 'app-people-search',
  imports: [IonicModule, TranslateModule, PersonRowComponent],
  templateUrl: './people-search.component.html',
  styleUrl: './people-search.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(keydown.escape)': 'close()',
  },
})
export class PeopleSearchComponent {
  readonly search = inject(PeopleSearchService);
  readonly friendshipState = inject(FriendshipStateService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly open = signal(false);

  readonly panelVisible = computed(
    () => this.open() && this.search.term().trim().length > 0,
  );

  onInput(value: string | null | undefined): void {
    this.search.setTerm(value ?? '');
    this.open.set(true);
  }

  close(): void {
    this.open.set(false);
  }

  onOpened(): void {
    this.search.clear();
    this.open.set(false);
  }

  onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  relationOf(uid: string): FriendRelation | null {
    return this.friendshipState.relations().get(uid) ?? null;
  }

  isBusy(uid: string): boolean {
    return this.friendshipState.busyUids().has(uid);
  }

  accept(uid: string): void {
    const request = this.friendshipState
      .incomingRequests()
      .find(friendship => this.friendshipState.otherMember(friendship) === uid);

    if (request) void this.friendshipState.accept(request);
  }
}
