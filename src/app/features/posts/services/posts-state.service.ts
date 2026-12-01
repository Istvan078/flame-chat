import { inject, Injectable, signal } from '@angular/core';
import { PostsService } from './posts.service';
import { Post } from '../models/post.model';
import { UserClass } from '../../people/user.model';
import { UtilityService } from 'src/app/services/utility.service';
import { PostReaction } from '../post-reactions';
import { AuthService } from 'src/app/core/session/auth.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { PostMood } from '../models/post-mood.model';
import { PostMediaService } from './post-media.service';
import { PostAttachment } from '../models/post-attachment.model';
import { PostPicture } from '../models/post-media.model';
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

  private readonly _posts = signal<Post[]>([]);
  readonly posts = this._posts.asReadonly();
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async loadPosts() {
    this.loading.set(true);
    this.error.set(null);

    try {
      const posts = await this.postsService.getPosts(false);
      const sortedPosts = [...(posts ?? [])].sort(
        (a, b) =>
          (b.sharedPubliclyNewestTimeStamp ?? b.timeStamp) -
          (a.sharedPubliclyNewestTimeStamp ?? a.timeStamp),
      );
      this._posts.set(sortedPosts);
      this.createTimeString();
    } catch (err) {
      this.error.set('Failed to load posts.');
      console.error(err);
    } finally {
      this.loading.set(false);
    }
  }

  addPost(post: Post) {
    this._posts.update(posts => [post, ...posts]);
  }

  async publishPost(
    message: string,
    selectedMood: string | undefined,
    userProfile: UserClass,
    userProfiles: UserClass[],
    attachments: readonly PostAttachment[] = [],
  ): Promise<void> {
    const uid = this.currentUserUid();
    if (!userProfile.key || !uid) {
      throw new Error('User is not initialized');
    }
    const postId = this.postsService.createPostId();
    const timeStamp = Date.now();

    let pictures: PostPicture[] = [];

    try {
      if (attachments.length > 0)
        pictures = await this.postMedia.uploadImages(attachments, uid, postId);

      const post: Omit<Post, 'id'> = {
        message: message.trim(),
        userKey: userProfile.key,
        displayName: userProfile.displayName ?? '',
        timeStamp,
        newestTimeStamp: timeStamp,
        isShared: 'yes',
        private: {
          isPrivate: false,
        },
        pictures,
        liked: [],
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
    }
  }

  updatePost(id: string, changes: Partial<Post>) {
    this._posts.update(posts =>
      posts.map(post => (post.id === id ? { ...post, ...changes } : post)),
    );
  }

  removePost(id: string) {
    this._posts.update(posts => posts.filter(p => p.id !== id));
  }

  async toggleReaction(postId: string, reaction: PostReaction) {
    const uid = this.currentUserUid();
    if (!uid) {
      throw new Error('User is not logged in');
    }
    const changes = await this.postsService.toggleReaction(
      postId,
      uid,
      reaction,
    );

    this.updatePost(postId, changes);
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
