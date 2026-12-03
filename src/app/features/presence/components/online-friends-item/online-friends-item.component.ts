import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';

import { TranslateModule } from '@ngx-translate/core';

import { OnlineFriend } from '../../presence.model';
import { IonicModule } from 'src/app/shared/ionic.module';

@Component({
  selector: 'app-online-friend-item',
  imports: [IonicModule, TranslateModule],
  templateUrl: './online-friends-item.component.html',
  styleUrl: './online-friends-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnlineFriendItemComponent {
  readonly friend = input.required<OnlineFriend>();
  readonly messageClick = output<string>();

  readonly failedPhoto = signal<string | null>(null);

  readonly initials = computed(() =>
    this.friend()
      .displayName.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(name => name.charAt(0).toUpperCase())
      .join(''),
  );

  constructor() {}

  openChat(): void {
    this.messageClick.emit(this.friend().uid);
  }
}
