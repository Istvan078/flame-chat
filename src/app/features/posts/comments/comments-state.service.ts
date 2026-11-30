import { computed, inject, Injectable, signal } from '@angular/core';
import { CommentsService } from './comments.service';
import { PostsStateService } from '../services/posts-state.service';
import { PostComment } from './comment.model';
import { ToastService } from 'src/app/shared/services/toast.service';
import { PostReaction } from '../post-reactions';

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
  readonly mutatingCommentId = signal<string | null>(null);
  readonly busy = computed(
    () =>
      this.loading() ||
      this.submitting() ||
      this.loadingReplyParent() !== null ||
      this.mutatingCommentId() !== null,
  );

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

  async getMyReaction(
    postId: string,
    commentId: string,
  ): Promise<PostReaction | null> {
    const uid = this.postsState.currentUserUid();
    if (!uid) return null;
    return this.commentsService.getMyReaction(postId, commentId, uid);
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

  async toggleReaction(
    postId: string,
    commentId: string,
    reaction: PostReaction,
  ): Promise<
    | {
        selectedReaction: PostReaction | null;
      }
    | undefined
  > {
    if (this.busy()) return undefined;
    const uid = this.postsState.currentUserUid();
    if (!uid) return undefined;
    this.mutatingCommentId.set(commentId);
    try {
      const { comment, selectedReaction } =
        await this.commentsService.toggleReaction(
          postId,
          commentId,
          uid,
          reaction,
        );

      this.patchCommentLists([comment]);
      this.toast.show('Reaction saved.', 'success');
      return { selectedReaction };
    } catch (err) {
      this.toast.show('Error at saving reaction.', 'error');
      return undefined;
    } finally {
      this.mutatingCommentId.set(null);
    }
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

  async editComment(
    postId: string,
    commentId: string,
    text: string,
  ): Promise<boolean> {
    if (this.busy()) return false;
    const uid = this.postsState.currentUserUid();
    if (!uid) return false;
    this.mutatingCommentId.set(commentId);

    try {
      const updatedComment = await this.commentsService.editComment(
        postId,
        commentId,
        uid,
        text,
      );
      this.patchCommentLists([updatedComment]);
      this.toast.show('Comment successfully updated.', 'success');
      return true;
    } catch (err) {
      this.toast.show("Couldn't update comment.", 'error');
      return false;
    } finally {
      this.mutatingCommentId.set(null);
    }
  }

  async deleteComment(postId: string, commentId: string): Promise<boolean> {
    if (this.busy()) return false;
    const uid = this.postsState.currentUserUid();
    if (!uid) return false;
    this.mutatingCommentId.set(commentId);

    try {
      const { commentsCount, removedIds, updatedComments } =
        await this.commentsService.deleteComment(postId, commentId, uid);
      this.patchCommentLists(updatedComments, removedIds);
      this.postsState.updatePost(postId, {
        commentsCount,
      });
      const targetId = this.replyTarget()?.id;
      if (
        targetId &&
        (targetId === commentId || removedIds.includes(targetId))
      ) {
        this.replyTarget.set(null);
      }
      return true;
    } catch (err) {
      this.toast.show("Couldn't delete comment.", 'error');
      return false;
    } finally {
      this.mutatingCommentId.set(null);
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

  patchCommentLists(
    updatedComments: PostComment[],
    removedIds: string[] = [],
  ): void {
    const updates = new Map(updatedComments.map(comm => [comm.id, comm]));
    console.log(updates);
    const removed = new Set(removedIds);
    const patch = (comments: PostComment[]) =>
      comments
        .filter(comm => !removed.has(comm.id))
        .map(comm => updates.get(comm.id) ?? comm);
    this._comments.update(patch);
    this._repliesByParent.update(curr =>
      Object.fromEntries(
        Object.entries(curr)
          .filter(([parentId]) => !removed.has(parentId))
          .map(([parentId, replies]) => [
            parentId,
            replies === undefined ? undefined : patch(replies),
          ]),
      ),
    );
  }
}
