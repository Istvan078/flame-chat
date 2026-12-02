import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { PostComment } from '../comment.model';
import { PeopleStateService } from 'src/app/features/people/people-state.service';
import { PostsStateService } from '../../services/posts-state.service';
import { UtilityService } from 'src/app/services/utility.service';
import { CommentsStateService } from '../comments-state.service';
import { ToastService } from 'src/app/shared/services/toast.service';
import { ModalController } from '@ionic/angular';
import { ConfirmationSheetComponent } from 'src/app/shared/components/confirmation-sheet/confirmation-sheet.component';
import { ReactionPickerComponent } from '../../reaction-picker/reaction-picker.component';
import { PostReaction } from '../../post-reactions';

@Component({
  selector: 'app-comment-item',
  imports: [ReactionPickerComponent],
  templateUrl: './comment-item.component.html',
  styleUrl: './comment-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommentItemComponent {
  readonly comment = input.required<PostComment>();
  readonly allowReply = input(true);
  readonly replyRequested = output<string>();

  readonly commentsState = inject(CommentsStateService);
  private readonly peopleState = inject(PeopleStateService);
  private readonly postsState = inject(PostsStateService);
  private readonly utilityService = inject(UtilityService);
  private readonly toast = inject(ToastService);
  private readonly modalCtrl = inject(ModalController);

  readonly menuOpen = signal(false);
  readonly editing = signal(false);
  readonly editText = signal('');
  readonly actionError = signal<string | null>(null);
  readonly myReaction = signal<PostReaction | null>(null);
  readonly reactionLoading = signal(false);
  readonly commentId = computed(() => this.comment().id);
  readonly commentPostId = computed(() => this.comment().postId);
  readonly author = computed(() =>
    this.peopleState.userProfiles().find(u => u.uid === this.comment().userId),
  );

  readonly isDeleted = computed(() => !!this.comment().deletedAt);
  readonly displayName = computed(
    () => this.author()?.displayName || 'Unknown user',
  );
  readonly profilePicture = computed(
    () => this.author()?.profilePicture || null,
  );
  readonly timeString = computed(() =>
    this.utilityService.calcMinutesPassed(this.comment().timeStamp),
  );
  readonly isOwnComment = computed(
    () => this.postsState.currentUserUid() === this.comment().userId,
  );

  readonly reactionCount = computed(() => this.comment().reactionsCount ?? 0);
  readonly topReactions = computed(() => {
    const counts = this.comment().reactionCounts ?? {};
    return Object.entries(counts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([reaction]) => reaction as PostReaction);
  });

  readonly canEdit = computed(() => {
    const text = this.editText().trim();
    return (
      text.length > 0 &&
      text.length <= 2000 &&
      text !== this.comment().text &&
      !this.isDeleted() &&
      this.isOwnComment() &&
      !this.commentsState.busy()
    );
  });

  constructor() {
    effect(onCleanup => {
      const postId = this.commentPostId();
      const commentId = this.commentId();
      const uid = this.postsState.currentUserUid();
      const deleted = this.isDeleted();
      let cancelled = false;

      onCleanup(() => {
        cancelled = true;
      });
      this.myReaction.set(null);
      if (!uid || deleted) {
        this.reactionLoading.set(false);
        return;
      }
      this.reactionLoading.set(true);
      this.commentsState
        .getMyReaction(postId, commentId)
        .then(reaction => {
          if (!cancelled) {
            this.myReaction.set(reaction);
          }
        })
        .catch(err => {
          console.error(err);
        })
        .finally(() => {
          if (!cancelled) {
            this.reactionLoading.set(false);
          }
        });
    });
  }

  startEditing(): void {
    if (!this.isOwnComment() || this.isDeleted() || this.commentsState.busy()) {
      return;
    }
    this.editText.set(this.comment().text);
    this.editing.set(true);
    this.menuOpen.set(false);
    this.actionError.set(null);
  }

  cancelEditing(): void {
    if (this.commentsState.busy()) return;
    this.editing.set(false);
    this.editText.set('');
    this.actionError.set(null);
  }

  async saveEdit(): Promise<void> {
    if (!this.canEdit()) return;
    const comment = this.comment();
    this.actionError.set(null);
    const success = await this.commentsState.editComment(
      comment.postId,
      comment.id,
      this.editText(),
    );
    if (success) {
      this.editing.set(false);
      this.editText.set('');
    } else {
      this.actionError.set('Failed to edit comment.');
      this.toast.show(this.actionError() as string, 'error');
    }
  }

  async deleteComment(): Promise<void> {
    if (!this.isOwnComment() || this.isDeleted() || this.commentsState.busy())
      return;
    this.menuOpen.set(false);
    const isConfirmed = await this.openModal();
    if (!isConfirmed) return;
    const comment = this.comment();
    this.actionError.set(null);
    const success = await this.commentsState.deleteComment(
      comment.postId,
      comment.id,
    );
    if (!success) {
      this.actionError.set('Failed to delete comment.');
      this.toast.show(this.actionError() as string, 'error');
      return;
    }
    this.toast.show('Deleted successfully', 'success');
  }

  async onReactionSelected(reaction: PostReaction): Promise<void> {
    if (this.commentsState.busy() || this.reactionLoading() || this.isDeleted())
      return;
    const uid = this.postsState.currentUserUid();
    if (!uid) return;
    this.actionError.set(null);
    const result = await this.commentsState.toggleReaction(
      this.comment().postId,
      this.comment().id,
      reaction,
    );
    if (result !== undefined) {
      if (uid === this.postsState.currentUserUid())
        this.myReaction.set(result.selectedReaction);
    } else {
      this.actionError.set('Failed to save reaction.');
    }
  }

  async openModal() {
    const modal = this.modalCtrl.create({
      component: ConfirmationSheetComponent,
      breakpoints: [0, 1],
      initialBreakpoint: 1,
      handle: true,
      backdropDismiss: true,
      cssClass: 'confirmation-modal',
      animated: true,
      componentProps: {
        icon: 'trash-outline',
        title: 'Are you sure you want to delete this comment?',
        description: 'The comment will be permanently removed from this post.',
        confirmText: 'Remove',
        cancelText: 'Cancel',
      },
    });
    (await modal).present();
    const { role } = await (await modal).onDidDismiss();
    return role === 'confirm';
  }
}
