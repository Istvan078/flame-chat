import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ProfileCacheService } from '../../profile-cache.service';
import { ProfileNavigationService } from '../../profile-navigation.service';
import { PersonAvatarComponent } from '../person-avatar/person-avatar.component';
import { OnlineFriendsStateService } from 'src/app/features/presence/online-friends-state.service';

@Component({
  selector: 'app-person-row',
  imports: [PersonAvatarComponent, TranslateModule],
  templateUrl: './person-row.component.html',
  styleUrl: './person-row.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonRowComponent {
  private readonly profileCache = inject(ProfileCacheService);
  private readonly profileNavigation = inject(ProfileNavigationService);
  private readonly onlineState = inject(OnlineFriendsStateService);

  readonly presence = computed(() =>
    this.onlineState.statuses().get(this.uid()),
  );

  readonly uid = input.required<string>();
  readonly opened = output<string>();

  readonly entry = computed(() => this.profileCache.entries().get(this.uid()));

  readonly profile = computed(() => {
    const entry = this.entry();
    return entry?.status === 'ready' ? entry.profile : null;
  });

  readonly loading = computed(() => {
    const entry = this.entry();
    return !entry || entry.status === 'loading';
  });

  constructor() {
    effect(() => {
      const uid = this.uid();
      untracked(() => this.profileCache.ensure([uid]));
    });
  }

  openProfile(): void {
    const uid = this.uid();
    this.opened.emit(uid);
    void this.profileNavigation.open(uid);
  }
}
