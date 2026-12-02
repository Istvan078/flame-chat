import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { IonIcon, ModalController } from '@ionic/angular';
import { IonicModule } from 'src/app/shared/ionic.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { Post } from '../models/post.model';
import { PeopleStateService } from '../../people/people-state.service';
import { ReactionPickerComponent } from '../reaction-picker/reaction-picker.component';
import { getPostReactions, PostReaction } from '../post-reactions';
import { PostsStateService } from '../services/posts-state.service';
import { ToastService } from 'src/app/shared/services/toast.service';
import { PostCommentsComponent } from '../comments/post-comments/post-comments.component';
import { getPostMood } from '../constants/post-mood';
import { PostGalleryComponent } from '../post-gallery/post-gallery.component';
import { ConfirmationSheetComponent } from 'src/app/shared/components/confirmation-sheet/confirmation-sheet.component';
import { PostVideoComponent } from '../post-video/post-video.component';
import { PostVideo } from '../models/post-media.model';
import { parseYoutubeId } from 'src/app/shared/utils/parse-link';
import { BottomSheetService } from 'src/app/shared/services/bottom-sheet.service';
import { ShareSheetComponent } from '../share-sheet/share-sheet.component';

@Component({
  selector: 'app-post-card',
  imports: [
    IonIcon,
    IonicModule,
    SharedModule,
    ReactionPickerComponent,
    PostCommentsComponent,
    PostGalleryComponent,
    PostVideoComponent,
  ],
  templateUrl: './post-card.component.html',
  styleUrl: './post-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostCardComponent {
  readonly post = input.required<Post>();
  private readonly peopleState = inject(PeopleStateService);
  private readonly postsState = inject(PostsStateService);
  private readonly toast = inject(ToastService);
  private readonly modalCtrl = inject(ModalController);
  private readonly bottomSheet = inject(BottomSheetService);
  readonly selectedReaction = signal<PostReaction | null>(null);
  readonly reacting = signal(false);
  readonly error = signal<string | null>(null);
  readonly menuOpen = signal(false);
  readonly deleting = signal(false);
  readonly commentsOpen = signal(false);
  readonly sharing = signal(false);
  readonly sharesCount = computed(() => this.post().sharesCount ?? 0);
  readonly video = computed<PostVideo | null>(() => {
    const p = this.post();
    if (p.video) return p.video;
    if (p.sharedPost?.video) return p.sharedPost.video;
    const id = parseYoutubeId(p.iFrame ?? p.sharedPost?.iFrame ?? '');
    return id ? { provider: 'youtube', videoId: id } : null;
  });
  readonly isOwnPost = computed(() => {
    const uid = this.postsState.currentUserUid();
    return this.post().ownerUid === uid;
  });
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
    this.peopleState
      .userProfiles()
      .find(user => user.key === this.post().userKey),
  );

  readonly sharedAuthor = computed(() => {
    const key = this.post().sharedPost?.userKey;
    return key
      ? this.peopleState.userProfiles().find(user => user.key === key)
      : undefined;
  });

  async onShare() {
    if (this.sharing()) return;
    const { data, role } = await this.bottomSheet.confirm({
      component: ShareSheetComponent,
      componentProps: {
        post: this.post(),
        title: 'Share this post?',
        icon: 'arrow-redo-outline',
        confirmText: 'Share now',
        cancelText: 'Cancel',
        textAreaPlaceholder: 'Write something about it...',
      },
    });
    if (role !== 'confirm') return;

    this.sharing.set(true);
    try {
      const me = this.peopleState.userProfile;
      if (!me) throw new Error('No profile');
      await this.postsState.sharePost(
        this.post(),
        data?.message ?? '',
        me,
        this.peopleState.userProfiles(),
      );
      this.toast.show('Post shared.', 'success');
    } catch (err) {
      this.toast.show('Failed to share post.', 'error');
    } finally {
      this.sharing.set(false);
    }
  }

  async onReactionSelected(reaction: PostReaction) {
    if (this.reacting()) return;
    this.reacting.set(true);
    this.error.set(null);

    try {
      await this.postsState.toggleReaction(this.post(), reaction);
      this.toast.show('Reaction saved.', 'success');
    } catch (err) {
      this.error.set('Failed to save reaction.');
      console.error(err);
      this.toast.show(this.error() ?? 'Error.', 'error');
    } finally {
      this.reacting.set(false);
    }
  }

  async onDeletePost(): Promise<void> {
    if (!this.isOwnPost() || this.deleting()) return;

    const bottomSheet = await this.modalCtrl.create({
      component: ConfirmationSheetComponent,
      animated: true,
      backdropDismiss: true,
      breakpoints: [0, 1],
      initialBreakpoint: 1,
      cssClass: 'confirmation-modal',
      componentProps: {
        icon: 'trash-outline',
        title: 'Are you sure you want to delete this post?',
        description: 'This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel',
      },
    });
    await bottomSheet.present();
    const { role } = await bottomSheet.onDidDismiss();
    this.menuOpen.set(false);
    if (role !== 'confirm') return;

    this.deleting.set(true);

    try {
      await this.postsState.deletePost(this.post());
    } catch (err) {
      this.toast.show('Failed to delete post.', 'error');
    } finally {
      this.deleting.set(false);
    }
  }

  toggleMenu() {
    this.menuOpen.update(val => !val);
  }

  toggleComments(): void {
    this.commentsOpen.update(open => !open);
  }
}
