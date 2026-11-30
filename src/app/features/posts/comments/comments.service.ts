import {
  EnvironmentInjector,
  inject,
  Injectable,
  runInInjectionContext,
} from '@angular/core';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { Post } from '../models/post.model';
import { PostComment } from './comment.model';
import { PostReaction } from '../post-reactions';

@Injectable({
  providedIn: 'root',
})
export class CommentsService {
  private readonly injector = inject(EnvironmentInjector);
  private readonly fireStore = inject(AngularFirestore);

  private readonly postsPath = 'users/posts/shared';

  private postRef(postId: string) {
    return runInInjectionContext(this.injector, () =>
      this.fireStore.doc<Post>(`${this.postsPath}/${postId}`),
    ).ref;
  }

  private commentsRef(postId: string) {
    return runInInjectionContext(this.injector, () =>
      this.fireStore.collection(`${this.postsPath}/${postId}/comments`),
    ).ref;
  }

  private reactionRef(postId: string, commentId: string, uid: string) {
    return this.commentsRef(postId)
      .doc(commentId)
      .collection('reactions')
      .doc(uid);
  }

  async getComments(
    postId: string,
    parentCommentId: string | null = null,
  ): Promise<PostComment[]> {
    const snapshot = await this.commentsRef(postId)
      .where('parentCommentId', '==', parentCommentId)
      .orderBy('timeStamp', 'desc')
      .limit(20)
      .get();
    return snapshot.docs.map(
      doc =>
        <PostComment>{
          ...(doc.data() as Partial<PostComment>),
          id: doc.id,
        },
    );
  }

  async getMyReaction(
    postId: string,
    commentId: string,
    uid: string,
  ): Promise<PostReaction | null> {
    const snapshot = await this.reactionRef(postId, commentId, uid).get();
    return snapshot.exists
      ? (snapshot.data()?.['reaction'] as PostReaction)
      : null;
  }

  async toggleReaction(
    postId: string,
    commentId: string,
    uid: string,
    reaction: PostReaction,
  ): Promise<{
    comment: PostComment;
    selectedReaction: PostReaction | null;
  }> {
    if (!uid) throw this.error('auth');
    const commentRef = this.commentsRef(postId).doc(commentId);
    const reactionRef = this.reactionRef(postId, commentId, uid);

    return runInInjectionContext(this.injector, () =>
      this.fireStore.firestore.runTransaction(async transaction => {
        const commentSnapshot = await transaction.get(commentRef);
        const reactionSnapshot = await transaction.get(reactionRef);
        if (!commentSnapshot.exists) this.error('no-data', 'Comment');
        const comment = commentSnapshot.data() as PostComment;
        if (comment.deletedAt) throw new Error('Comment has been deleted!');
        const previousReaction = reactionSnapshot.exists
          ? (reactionSnapshot.data()?.['reaction'] as PostReaction)
          : null;
        const nextReaction = previousReaction === reaction ? null : reaction;
        const reactionCounts = {
          ...comment.reactionCounts,
        };

        // Remove previous reaction
        if (previousReaction)
          reactionCounts[previousReaction] =
            Math.max(0, reactionCounts[previousReaction] ?? 0) - 1;
        // Add new reaction
        if (nextReaction) {
          reactionCounts[nextReaction] =
            (reactionCounts[nextReaction] ?? 0) + 1;
          transaction.set(reactionRef, { reaction: nextReaction });
        } else transaction.delete(reactionRef);
        const reactionsCount = Object.values(reactionCounts).reduce(
          (acc, curr) => acc + curr,
          0,
        );
        const changes: Partial<PostComment> = {
          reactionCounts,
          reactionsCount,
        };
        transaction.update(commentRef, changes);
        return {
          comment: {
            ...comment,
            ...changes,
          },
          selectedReaction: nextReaction,
        };
      }),
    );
  }

  async addComment(
    postId: string,
    uid: string,
    text: string,
    parentCommentId: string | null = null,
  ): Promise<{
    comment: PostComment;
    commentsCount: number;
    parentRepliesCount: number | null;
  }> {
    const trimmedText = text.trim();
    if (!trimmedText || trimmedText.length > 2000)
      throw new Error('Invalid comment text.');
    if (!uid) throw new Error('User is not logged in.');
    const postRef = this.postRef(postId);
    const commentsRef = this.commentsRef(postId);
    const commentRef = commentsRef.doc();

    const parentRef = parentCommentId ? commentsRef.doc(parentCommentId) : null;

    const comment: PostComment = {
      id: commentRef.id,
      postId: postId,
      userId: uid,
      text: trimmedText,
      timeStamp: Date.now(),
      parentCommentId,
      reactionsCount: 0,
      reactionCounts: {},
      repliesCount: 0,
    };

    return runInInjectionContext(this.injector, () =>
      this.fireStore.firestore.runTransaction(async transaction => {
        const snapshot = await transaction.get(postRef);
        if (!snapshot.exists) throw new Error('Post not found.');
        const post = snapshot.data() as Post;
        const commentsCount = (post.commentsCount ?? 0) + 1;
        let parentRepliesCount: number | null = null;
        if (parentRef) {
          const parentSnapshot = await transaction.get(parentRef);
          if (!parentSnapshot.exists)
            throw new Error('Parent comment not found');
          const parent = parentSnapshot.data() as PostComment;
          if (parent.deletedAt)
            throw new Error('Parent comment has been deleted.');
          if (parent.parentCommentId !== null)
            throw new Error('Nested replies are not supported');
          parentRepliesCount = (parent.repliesCount ?? 0) + 1;
        }
        if (parentRef && parentRepliesCount !== null)
          transaction.update(parentRef, {
            repliesCount: parentRepliesCount,
          });
        transaction.set(commentRef, comment);
        transaction.update(postRef, { commentsCount });
        return {
          comment,
          commentsCount,
          parentRepliesCount,
        };
      }),
    );
  }

  async editComment(
    postId: string,
    commentId: string,
    uid: string,
    text: string,
  ): Promise<PostComment> {
    const trimmedText = text.trim();
    if (!trimmedText || trimmedText.length > 2000)
      throw new Error('Invalid comment text');
    const commentRef = this.commentsRef(postId).doc(commentId);

    return runInInjectionContext(this.injector, () =>
      this.fireStore.firestore.runTransaction(async transaction => {
        const snapshot = await transaction.get(commentRef);
        if (!snapshot.exists) throw this.error('no-data', 'Comment');
        const comment = snapshot.data() as PostComment;
        if (!uid || comment.userId !== uid) throw this.error('auth');
        if (comment.deletedAt) throw new Error('Comment has been deleted');
        const changes: Partial<PostComment> = {
          text: trimmedText,
          editedAt: Date.now(),
        };
        transaction.update(commentRef, changes);
        return {
          ...comment,
          ...changes,
        };
      }),
    );
  }

  deleteComment(postId: string, commentId: string, uid: string) {
    const postRef = this.postRef(postId);
    const commentsRef = this.commentsRef(postId);
    const commentRef = commentsRef.doc(commentId);

    return runInInjectionContext(this.injector, () =>
      this.fireStore.firestore.runTransaction(async transaction => {
        const postSnapshot = await transaction.get(postRef);
        const commentSnapshot = await transaction.get(commentRef);
        if (!postSnapshot.exists || !commentSnapshot.exists)
          throw new Error('Post or comment not found');
        const post = postSnapshot.data() as Post;
        const comment = commentSnapshot.data() as PostComment;
        if (!uid || comment.userId !== uid)
          throw new Error('Permission denied');
        if (comment.deletedAt) throw new Error('Comment already deleted');
        const parentRef = comment.parentCommentId
          ? commentsRef.doc(comment.parentCommentId)
          : null;
        const parentSnapshot = parentRef
          ? await transaction.get(parentRef)
          : null;
        if (parentRef && !parentSnapshot?.exists)
          throw new Error('Parent comment not found');
        const removedIds: string[] = [];
        const updatedComments: PostComment[] = [];
        const commentsCount = Math.max(0, (post.commentsCount ?? 0) - 1);

        // Soft delete
        if (comment.repliesCount > 0) {
          const changes: Partial<PostComment> = {
            text: '',
            deletedAt: Date.now(),
          };
          transaction.update(commentRef, changes);
          updatedComments.push({
            ...comment,
            ...changes,
          });
        } else {
          // Hard delete
          transaction.delete(commentRef);
          removedIds.push(commentId);
        }

        // Update the parent comment if this is a reply.
        if (parentRef && parentSnapshot?.exists) {
          const parentComm = parentSnapshot.data() as PostComment;
          const repliesCount = Math.max(0, parentComm.repliesCount - 1);
          if (parentComm.deletedAt && repliesCount === 0) {
            transaction.delete(parentRef);
            removedIds.push(parentComm.id);
          } else {
            transaction.update(parentRef, {
              repliesCount,
            });
            updatedComments.push({
              ...parentComm,
              repliesCount,
            });
          }
        }
        transaction.update(postRef, {
          commentsCount,
        });
        return {
          commentsCount,
          removedIds,
          updatedComments,
        };
      }),
    );
  }

  error(issue: 'auth' | 'no-data', errorData?: string) {
    if (issue === 'auth') return new Error('Permission denied');
    if (issue === 'no-data') return new Error(`${errorData} not found`);
  }
}
