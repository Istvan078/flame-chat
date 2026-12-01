import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { IonicModule } from 'src/app/shared/ionic.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { Post } from '../models/post.model';
import { DomSanitizer } from '@angular/platform-browser';
import { PeopleStateService } from '../../people/people-state.service';
import { ReactionPickerComponent } from '../reaction-picker/reaction-picker.component';
import { getPostReactions, PostReaction } from '../post-reactions';
import { PostsStateService } from '../services/posts-state.service';
import { ToastService } from 'src/app/shared/services/toast.service';
import { PostCommentsComponent } from '../comments/post-comments/post-comments.component';
import { getPostMood } from '../constants/post-mood';

@Component({
  selector: 'app-post-card',
  imports: [
    IonIcon,
    IonicModule,
    SharedModule,
    ReactionPickerComponent,
    PostCommentsComponent,
  ],
  templateUrl: './post-card.component.html',
  styleUrl: './post-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostCardComponent {
  readonly post = input.required<Post>();
  private readonly sanitizer = inject(DomSanitizer);
  private readonly peopleState = inject(PeopleStateService);
  private readonly postsState = inject(PostsStateService);
  private readonly toast = inject(ToastService);
  readonly selectedReaction = signal<PostReaction | null>(null);
  readonly reacting = signal(false);
  readonly error = signal<string | null>(null);
  readonly commentsOpen = signal(false);
  readonly reactions = computed(() => getPostReactions(this.post()));
  readonly postMood = computed(() => getPostMood(this.post()));
  readonly myReaction = computed(() => {
    const uid = this.postsState.currentUserUid();
    return uid ? (this.reactions()[uid] ?? null) : null;
  });
  readonly reactionCount = computed(() => Object.keys(this.reactions()).length);
  readonly topReactions = computed(() => {
    const counts = new Map<PostReaction, number>();

    Object.values(this.reactions()).forEach(reac => {
      counts.set(reac, (counts.get(reac) ?? 0) + 1);
    });

    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([reac]) => reac);
  });

  readonly author = computed(() =>
    this.peopleState.userProfiles.find(
      user => user.key === this.post().userKey,
    ),
  );

  readonly iframeUrl = computed(() => {
    const src = this.post().iFrame;
    if (!src) return null;

    try {
      const url = new URL(src);
      const isYoutube =
        url.origin === 'https://www.youtube.com' &&
        /^\/embed\/[\w-]{11}$/.test(url.pathname);
      if (url.username || url.password) return null;
      if (!isYoutube) return null;
      return this.sanitizer.bypassSecurityTrustResourceUrl(url.href);
    } catch (err) {
      return null;
    }
  });

  async onReactionSelected(reaction: PostReaction) {
    if (this.reacting()) return;
    this.reacting.set(true);
    this.error.set(null);

    try {
      await this.postsState.toggleReaction(this.post().id, reaction);
      this.toast.show('Reaction saved.', 'success');
    } catch (err) {
      this.error.set('Failed to save reaction.');
      console.error(err);
      this.toast.show(this.error() ?? 'Error.', 'error');
    } finally {
      this.reacting.set(false);
    }
  }

  toggleComments(): void {
    this.commentsOpen.update(open => !open);
  }
}
