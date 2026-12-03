import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { OnlineFriendItemComponent } from '../online-friends-item/online-friends-item.component';
import { TranslateModule } from '@ngx-translate/core';
import { OnlineFriendsStateService } from '../../online-friends-state.service';
import { FriendshipStateService } from 'src/app/features/friendships/friendship-state.service';

@Component({
  selector: 'app-online-friends',
  standalone: true,
  imports: [OnlineFriendItemComponent, TranslateModule],
  templateUrl: './online-friends.component.html',
  styleUrl: './online-friends.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnlineFriendsComponent {
  readonly state = inject(OnlineFriendsStateService);
  readonly friendshipState = inject(FriendshipStateService);

  readonly messageClick = output<string>();

  private readonly previewCount = 3;

  readonly showAll = signal(false);

  readonly visibleFriends = computed(() => {
    const friends = this.state.onlineFriends();

    return this.showAll() ? friends : friends.slice(0, this.previewCount);
  });
  readonly canShowAll = computed(
    () => this.state.onlineFriends().length > this.previewCount,
  );
  readonly loading = computed(
    () =>
      this.friendshipState.loading() ||
      this.state.profilesLoading() ||
      this.friendshipState.friendUids().some(uid => {
        const status = this.state.statuses().get(uid);

        return !status || status === 'loading';
      }),
  );
  readonly hasUnavailable = computed(() =>
    this.friendshipState
      .friendUids()
      .some(uid => this.state.statuses().get(uid) === 'unavailable'),
  );
  readonly hasMissingProfiles = computed(
    () =>
      !this.state.profilesLoading() &&
      this.state.onlineCount() > this.state.onlineFriends().length,
  );

  toggleShowAll(): void {
    this.showAll.update(value => !value);
  }
}
