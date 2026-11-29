import {
  Component,
  ChangeDetectionStrategy,
  input,
  output,
  signal,
  computed,
} from '@angular/core';

import { POST_REACTIONS, PostReaction } from '../post-reactions';
import { IonIcon } from '@ionic/angular';

@Component({
  selector: 'app-reaction-picker',
  templateUrl: './reaction-picker.component.html',
  styleUrl: './reaction-picker.component.scss',
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReactionPickerComponent {
  readonly selectedReaction = input<PostReaction | null>(null);
  readonly disabled = input(false);
  readonly reactionSelected = output<PostReaction>();
  readonly isOpen = signal(false);
  readonly expanded = signal(false);

  readonly visibleReactions = computed(() =>
    this.expanded() ? POST_REACTIONS : POST_REACTIONS.slice(0, 7),
  );

  selectReaction(reaction: PostReaction) {
    this.reactionSelected.emit(reaction);
    this.isOpen.set(false);
    this.expanded.set(false);
  }
}
