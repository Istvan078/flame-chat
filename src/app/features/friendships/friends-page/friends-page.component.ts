import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { PeopleSearchComponent } from 'src/app/features/people/components/people-search/people-search.component';
import { PersonRowComponent } from 'src/app/features/people/components/person-row/person-row.component';
import { ProfileCacheService } from 'src/app/features/people/profile-cache.service';
import { IonicModule } from 'src/app/shared/ionic.module';
import { BottomSheetService } from 'src/app/shared/services/bottom-sheet.service';
import { FriendRequestsComponent } from '../components/friend-requests/friend-requests.component';
import { FriendSuggestionsComponent } from '../components/friend-suggestions/friend-suggestions.component';
import { FriendshipStateService } from '../friendship-state.service';
import { Friendship } from '../friendship.model';
import { DividerComponent } from 'src/app/shared/components/divider/divider.component';
import {
  FriendAction,
  FriendActionsSheetComponent,
} from '../components/friend-actions-sheet/friend-actions-sheet.component';
import { ProfileNavigationService } from '../../people/profile-navigation.service';
import { BrowserModule } from '@angular/platform-browser';
import { NgClass } from '@angular/common';
import { OnlineFriendsComponent } from '../../presence/components/online-friends/online-friends.component';
import { OnlineFriendsStateService } from '../../presence/online-friends-state.service';

@Component({
  selector: 'app-friends-page',
  imports: [
    IonicModule,
    TranslateModule,
    RouterLink,
    PersonRowComponent,
    PeopleSearchComponent,
    FriendRequestsComponent,
    FriendSuggestionsComponent,
    DividerComponent,
    OnlineFriendsComponent,
  ],
  templateUrl: './friends-page.component.html',
  styleUrl: './friends-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsPageComponent {
  readonly friendshipState = inject(FriendshipStateService);
  readonly onlineState = inject(OnlineFriendsStateService);
  private readonly profileCache = inject(ProfileCacheService);
  private readonly bottomSheet = inject(BottomSheetService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);
  private readonly profileNavigation = inject(ProfileNavigationService);

  readonly onlineFriendships = computed(() =>
    this.friendshipState
      .acceptedFriends()
      .filter(
        fr =>
          this.onlineState
            .statuses()
            .get(this.friendshipState.otherMember(fr)) === 'online',
      ),
  );

  selected: 'all' | 'online' | 'fr-requests' = 'all';

  isBusy(friendship: Friendship): boolean {
    return this.friendshipState
      .busyUids()
      .has(this.friendshipState.otherMember(friendship));
  }

  openChat(friendship: Friendship): void {
    void this.router.navigate([
      '/message',
      this.friendshipState.otherMember(friendship),
    ]);
  }

  async openFriendMenu(friendShip: Friendship): Promise<void> {
    const uid = this.friendshipState.otherMember(friendShip);
    const { data, role } = await this.bottomSheet.open<FriendAction>({
      component: FriendActionsSheetComponent,
      componentProps: { friend: this.profileCache.profileOf(uid) },
      cssClass: 'confirmation-modal',
    });

    if (role !== 'select') return;

    switch (data) {
      case 'profile':
        this.openProfile(friendShip);
        break;

      case 'remove':
        await this.confirmRemove(friendShip);
        break;

      case 'block':
        await this.confirmBlock(friendShip);
        break;
    }
  }

  async openProfile(friendShip: Friendship): Promise<void> {
    await this.profileNavigation.open(
      this.friendshipState.otherMember(friendShip),
    );
  }

  async confirmBlock(friendShip: Friendship): Promise<void> {
    const otherUid = this.friendshipState.otherMember(friendShip);

    const name = this.profileCache.profileOf(otherUid)?.displayName;

    const { data, role } = await this.bottomSheet.confirm({
      componentProps: {
        icon: 'ban-outline',
        title: this.translate.instant('friends.blockDialog.title', { name }),
        description: this.translate.instant('friends.blockDialog.description'),
        confirmText: this.translate.instant('friends.blockDialog.confirm'),
        cancelText: this.translate.instant('friends.blockDialog.cancel'),
      },
    });
    if (role !== 'confirm') return;
    await this.friendshipState.block(otherUid);
  }

  async confirmRemove(friendship: Friendship): Promise<void> {
    const uid = this.friendshipState.otherMember(friendship);
    const name =
      this.profileCache.profileOf(uid)?.displayName ||
      this.translate.instant('friends.unknownUser');

    const { role } = await this.bottomSheet.confirm({
      componentProps: {
        icon: 'trash-outline',
        title: this.translate.instant('friends.removeDialog.title', { name }),
        description: this.translate.instant('friends.removeDialog.description'),
        confirmText: this.translate.instant('friends.removeDialog.confirm'),
        cancelText: this.translate.instant('friends.removeDialog.cancel'),
      },
    });
    if (role !== 'confirm') return;

    await this.friendshipState.remove(friendship);
  }
}
