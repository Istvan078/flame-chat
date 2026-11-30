import { inject, Injectable, signal } from '@angular/core';
import { CommentsService } from './comments.service';
import { PostsStateService } from '../services/posts-state.service';
import { PostComment } from './comment.model';
import { ToastService } from 'src/app/shared/services/toast.service';

@Injectable()
export class CommentsStateService {
  private readonly commentsService = inject(CommentsService);
  private readonly toast = inject(ToastService);
  private readonly postsState = inject(PostsStateService);

  private readonly _comments = signal<PostComment[]>([]);

  readonly comments = this._comments.asReadonly();
  readonly loading = signal(false);
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);
  readonly submitError = signal<string | null>(null);

  async loadComments(postId: string) {
    if (this.loading() || this.submitting()) return;
    this.loading.set(true);
    this.error.set(null);

    try {
      const comments = await this.commentsService.getComments(postId);
      this._comments.set(comments);
    } catch (err: any) {
      this.error.set(`Failed to load the comments: ${err.message}`);
      this.toast.show(this.error() as string, 'error');
    } finally {
      this.loading.set(false);
    }
  }

  async addComment(postId: string, text: string): Promise<boolean> {
    if (this.submitting() || this.loading()) return false;
    this.submitError.set(null);
    const trimmedText = text.trim();
    const uid = this.postsState.currentUserUid();
    if (!uid) {
      this.submitError.set('Please sign in first.');
      return false;
    }
    if (!trimmedText || trimmedText.length > 2000) {
      this.submitError.set('Invalid comment text.');
      return false;
    }
    this.submitting.set(true);

    try {
      const { comment, commentsCount } = await this.commentsService.addComment(
        postId,
        uid,
        trimmedText,
      );
      this._comments.update(comments => [comment, ...comments]);
      this.postsState.updatePost(postId, { commentsCount });
      this.toast.show('Comment added.', 'success');
      return true;
    } catch (err) {
      this.submitError.set('Failed to publish comment.');
      this.toast.show(this.error() as string, 'error');
      return false;
    } finally {
      this.submitting.set(false);
    }
  }
}
