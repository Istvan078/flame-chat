import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { PersonRowComponent } from 'src/app/features/people/components/person-row/person-row.component';
import { IonicModule } from 'src/app/shared/ionic.module';
import { FriendshipStateService } from '../../friendship-state.service';
import { Friendship } from '../../friendship.model';
import { DividerComponent } from 'src/app/shared/components/divider/divider.component';

@Component({
  selector: 'app-friend-requests',
  imports: [IonicModule, TranslateModule, PersonRowComponent, DividerComponent],
  templateUrl: './friend-requests.component.html',
  styleUrl: './friend-requests.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendRequestsComponent {
  readonly friendshipState = inject(FriendshipStateService);

  isBusy(friendship: Friendship): boolean {
    return this.friendshipState
      .busyUids()
      .has(this.friendshipState.otherMember(friendship));
  }
}
