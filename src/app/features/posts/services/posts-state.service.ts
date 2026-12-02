import { inject, Injectable, signal } from '@angular/core';
import { PostCursor, PostsService } from './posts.service';
import { Post, SharedPost } from '../models/post.model';
import { UserClass } from '../../people/user.model';
import { UtilityService } from 'src/app/services/utility.service';
import { getPostReactions, PostReaction } from '../post-reactions';
import { AuthService } from 'src/app/core/session/auth.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PostMediaService } from './post-media.service';
import { PostAttachment } from '../models/post-attachment.model';
import { PostPicture, PostVideo } from '../models/post-media.model';
import { ToastService } from 'src/app/shared/services/toast.service';

@Injectable({
  providedIn: 'root',
})
export class PostsStateService {
  private readonly postsService = inject(PostsService);
  private readonly utilityService = inject(UtilityService);
  private readonly auth = inject(AuthService);
  private readonly postMedia = inject(PostMediaService);
  private readonly toast = inject(ToastService);

  readonly currentUserUid = toSignal(
    this.auth.isLoggedIn().pipe(map(u => u?.uid ?? null)),
    {
      initialValue: null,
    },
  );

  private readonly pageSize = 10;
  private cursor: PostCursor | null = null;

  readonly hasMore = signal(true);
  readonly loadingMore = signal(false);
  private readonly _posts = signal<Post[]>([]);
  readonly posts = this._posts.asReadonly();
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async loadPosts() {
    this.loading.set(true);
    this.error.set(null);

    try {
      const page = await this.postsService.getFeedPage(this.pageSize);
      this.cursor = page.cursor; // Store the bookmark for the next page
      this.hasMore.set(page.hasMore);
      this._posts.set(page.posts);

      this.createTimeString();
    } catch (err) {
      this.error.set('Failed to load posts.');
      console.error(err);
    } finally {
      this.loading.set(false);
    }
  }

  async loadMorePosts() {
    if (!this.hasMore() || !this.cursor || this.loadingMore()) return;
    this.loadingMore.set(true);

    try {
      // Getting next page with the last bookmarked doc(cursor)
      const page = await this.postsService.getFeedPage(
        this.pageSize,
        this.cursor,
      );
      this.cursor = page.cursor ?? this.cursor;
      this.hasMore.set(page.hasMore);

      this._posts.update(posts => {
        const ids = new Set(posts.map(p => p.id));
        return [...posts, ...page.posts.filter(p => !ids.has(p.id))];
      });
      this.createTimeString();
    } catch (err) {
      this.toast.show('Failed to load more posts.', 'error');
    } finally {
      this.loadingMore.set(false);
    }
  }

  addPost(post: Post) {
    this._posts.update(posts =>
      [post, ...posts].map(post => {
        post.timeString = this.utilityService.calcMinutesPassed(
          post.newestTimeStamp ? post.newestTimeStamp : post.timeStamp,
        );
        return post;
      }),
    );
  }

  async sharePost(
    original: Post,
    message: string,
    userProf: UserClass,
    userProfs: UserClass[],
  ) {
    const uid = this.currentUserUid();
    if (!uid || !userProf.key) throw new Error('User is not initialized.');

    const source: SharedPost = original.sharedPost ?? {
      id: original.id,
      ownerUid: original.ownerUid ?? '',
      userKey: original.userKey,
      displayName: original.displayName,
      message: original.message ?? '',
      pictures: original.pictures ?? [],
      iFrame: original.iFrame ?? '',
      ...(original.video ? { video: original.video } : {}),
      timeStamp: original.timeStamp,
    };

    const timeStamp = Date.now();
    const post: Omit<Post, 'id'> = {
      message: message.trim(),
      userKey: userProf.key,
      ownerUid: uid,
      displayName: userProf.displayName ?? '',
      timeStamp,
      newestTimeStamp: timeStamp,
      isShared: 'yes',
      private: { isPrivate: false },
      pictures: [],
      comments: [],
      commentsCount: 0,
      mood: '',
      notSeen: userProfs.filter(u => u.uid !== uid).map(u => u.uid),
      sharedPost: source,
    };
    const { newPost, sharesCount } = await this.postsService.sharePost(
      post,
      source.id,
    );
    this.addPost(newPost);
    this.updatePost(source.id, { sharesCount });
  }

  async publishPost(
    message: string,
    selectedMood: string | undefined,
    userProfile: UserClass,
    userProfiles: UserClass[],
    attachments: readonly PostAttachment[] = [],
    video: PostVideo | null = null,
  ): Promise<void> {
    const uid = this.currentUserUid();
    if (!userProfile.key || !uid) throw new Error('User is not initialized');

    if (video && attachments.length > 0)
      throw new Error('A post can contain either images or a video.');

    const postId = this.postsService.createPostId();
    const timeStamp = Date.now();

    let pictures: PostPicture[] = [];

    try {
      if (attachments.length > 0)
        pictures = await this.postMedia.uploadImages(attachments, uid, postId);

      const post: Omit<Post, 'id'> = {
        message: message.trim(),
        userKey: userProfile.key,
        ownerUid: uid,
        displayName: userProfile.displayName ?? '',
        timeStamp,
        newestTimeStamp: timeStamp,
        isShared: 'yes',
        private: {
          isPrivate: false,
        },
        pictures,
        ...(video ? { video } : {}),
        comments: [],
        commentsCount: 0,
        mood: selectedMood ? selectedMood : '',
        notSeen: userProfiles
          .filter(user => user.uid !== userProfile.uid)
          .map(user => user.uid),
      };

      const createdPost = await this.postsService.createPostWithId(
        post,
        postId,
      );

      this.addPost(createdPost);
      this.toast.show('Post created successfully.', 'success');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'permission-denied' || code === 'invalid-argument') {
        const paths = pictures.flatMap(pic =>
          pic.storagePath ? [pic.storagePath] : [],
        );
        await this.postMedia.deleteImages(paths);
      }
      this.toast.show(`Failed creating post: ${code}`, 'error');
      throw err;
    }
  }

  updatePost(id: string, changes: Partial<Post>) {
    this._posts.update(posts =>
      posts.map(post => (post.id === id ? { ...post, ...changes } : post)),
    );
  }

  async deletePost(post: Post): Promise<void> {
    const uid = this.currentUserUid();
    if (!uid) {
      throw new Error('You cannot delete this post.');
    }

    const allowedPaths = [0, 1, 2].map(
      index => `public-posts/${uid}/${post.id}/${index}.webp`,
    );

    const paths = (post.pictures ?? [])
      .flatMap(picture => picture.storagePath || [])
      .filter(path => allowedPaths.includes(path));

    // Delete Firestore document
    await this.postsService.deletePublicPost(post.id);

    // Signal update
    this.removePost(post.id);

    // Delete storage files
    try {
      await this.postMedia.deleteImages([...new Set(paths)]);
      this.toast.show('Post deleted successfully.', 'success');
    } catch (error) {
      this.toast.show('Post deleted, but image cleanup failed.', 'error');
      return;
    }
  }

  removePost(id: string) {
    this._posts.update(posts => posts.filter(p => p.id !== id));
  }

  async toggleReaction(post: Post, reaction: PostReaction) {
    const uid = this.currentUserUid();
    if (!uid) {
      throw new Error('User is not logged in');
    }
    const current = getPostReactions(post)[uid] ?? null;
    const next = current === reaction ? null : reaction;

    await this.postsService.setReaction(post.id, uid, next);

    const reactions = { ...(post.reactions ?? {}) };
    if (next) reactions[uid] = next;
    else delete reactions[uid];
    this.updatePost(post.id, { reactions });
  }

  createTimeString() {
    this._posts.update(posts =>
      posts.map(post => {
        post.timeString = this.utilityService.calcMinutesPassed(
          post.newestTimeStamp ?? post.timeStamp,
        );
        return post;
      }),
    );
  }
}
