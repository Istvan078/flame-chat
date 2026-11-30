import {
  EnvironmentInjector,
  inject,
  Injectable,
  runInInjectionContext,
} from '@angular/core';
import { AngularFirestore } from '@angular/fire/compat/firestore';
import { Post } from '../models/post.model';
import { PostComment } from './comment.model';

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
      repliesCount: 0,
      reactionsCount: 0,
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
}
