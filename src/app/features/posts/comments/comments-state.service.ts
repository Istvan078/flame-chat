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
  readonly replyTarget = signal<{ id: string; displayName: string } | null>(
    null,
  );
  private readonly _repliesByParent = signal<
    Record<string, PostComment[] | undefined>
  >({});
  readonly repliesByParent = this._repliesByParent.asReadonly();
  readonly loadingReplyParent = signal<string | null>(null);
  readonly replyLoadError = signal<string | null>(null);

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

  async loadReplies(postId: string, parentCommentId: string): Promise<void> {
    if (this.loadingReplyParent()) return;
    this.loadingReplyParent.set(parentCommentId);
    this.replyLoadError.set(null);

    try {
      const replies = await this.commentsService.getComments(
        postId,
        parentCommentId,
      );
      this._repliesByParent.update(current => ({
        ...current,
        [parentCommentId]: replies,
      }));
    } catch (err) {
      this.replyLoadError.set("Couldn't load replies.");
      this.toast.show(this.replyLoadError() as string, 'error');
    } finally {
      this.loadingReplyParent.set(null);
    }
  }

  async toggleReplies(postId: string, parentCommentId: string) {
    if (this.loadingReplyParent() || this.submitting()) return;
    const replies = this.repliesByParent()[parentCommentId];
    if (replies !== undefined) {
      this._repliesByParent.update(current => ({
        ...current,
        [parentCommentId]: undefined,
      }));
      return;
    }
    await this.loadReplies(postId, parentCommentId);
  }

  async addComment(postId: string, text: string): Promise<boolean> {
    if (this.submitting() || this.loading() || this.loadingReplyParent())
      return false;
    this.submitError.set(null);
    const trimmedText = text.trim();
    const uid = this.postsState.currentUserUid();
    const parentCommentId = this.replyTarget()?.id ?? null;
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
      const { comment, commentsCount, parentRepliesCount } =
        await this.commentsService.addComment(
          postId,
          uid,
          trimmedText,
          parentCommentId,
        );
      this.postsState.updatePost(postId, { commentsCount });
      if (parentCommentId) {
        this._comments.update(comments =>
          comments.map(item =>
            item.id === parentCommentId
              ? {
                  ...item,
                  repliesCount: parentRepliesCount ?? item.repliesCount,
                }
              : item,
          ),
        );
        const existingReplies = this.repliesByParent()[parentCommentId];
        if (existingReplies !== undefined) {
          this._repliesByParent.update(current => ({
            ...current,
            [parentCommentId]: [comment, ...existingReplies].slice(0, 20),
          }));
        } else await this.loadReplies(postId, parentCommentId);
      } else this._comments.update(comments => [comment, ...comments]);

      this.replyTarget.set(null);
      this.toast.show('Comment added.', 'success');
      return true;
    } catch (err: any) {
      this.submitError.set(`Failed to publish comment: ${err.message}`);
      this.toast.show(this.submitError() as string, 'error');
      return false;
    } finally {
      this.submitting.set(false);
    }
  }

  setReplyTarget(commentId: string, displayName: string): void {
    if (this.submitting()) return;
    this.replyTarget.set({
      id: commentId,
      displayName,
    });
    this.submitError.set(null);
  }

  cancelReply(): void {
    if (this.submitting()) return;
    this.replyTarget.set(null);
  }
}
