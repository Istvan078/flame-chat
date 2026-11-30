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
  ): Promise<{ comment: PostComment; commentsCount: number }> {
    const trimmedText = text.trim();
    if (!trimmedText || trimmedText.length > 2000)
      throw new Error('Invalid comment text.');
    if (!uid) throw new Error('User is not logged in.');
    const postRef = this.postRef(postId);
    const commentRef = this.commentsRef(postId).doc();

    const comment: PostComment = {
      id: commentRef.id,
      postId: postId,
      userId: uid,
      text: trimmedText,
      timeStamp: Date.now(),
      parentCommentId: undefined,
      repliesCount: 0,
      reactionsCount: 0,
    };

    return runInInjectionContext(this.injector, () =>
      this.fireStore.firestore.runTransaction(async transaction => {
        const snapshot = await transaction.get(postRef);
        if (!snapshot.exists) throw new Error('Post not found.');
        const post = snapshot.data() as Post;
        const commentsCount = (post.commentsCount ?? 0) + 1;
        transaction.set(commentRef, comment);
        transaction.update(postRef, { commentsCount });
        return {
          comment,
          commentsCount,
        };
      }),
    );
  }
}
