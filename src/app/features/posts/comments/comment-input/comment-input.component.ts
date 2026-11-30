import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { CommentsStateService } from '../comments-state.service';
import { IonicModule } from 'src/app/shared/ionic.module';

@Component({
  selector: 'app-comment-input',
  imports: [IonicModule],
  templateUrl: './comment-input.component.html',
  styleUrl: './comment-input.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentInputComponent {
  readonly postId = input.required<string>();

  readonly commentsState = inject(CommentsStateService);

  readonly commentText = signal('');
  readonly maxLength = 2000;

  readonly canSubmit = computed(() => {
    const trimmedText = this.commentText().trim();

    return (
      trimmedText.length > 0 &&
      trimmedText.length <= this.maxLength &&
      !this.commentsState.submitting() &&
      !this.commentsState.loading() &&
      !this.commentsState.error() &&
      !this.commentsState.loadingReplyParent() &&
      !this.commentsState.mutatingCommentId()
    );
  });

  async onSubmit(event: Event) {
    event.preventDefault();
    if (!this.canSubmit()) return;
    const success = await this.commentsState.addComment(
      this.postId(),
      this.commentText(),
    );
    if (success) this.commentText.set('');
  }
}
