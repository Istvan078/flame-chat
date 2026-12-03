import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { IonicModule } from 'src/app/shared/ionic.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { PostsStateService } from '../services/posts-state.service';
import { UserClass } from '../../people/user.model';
import { POST_MOODS } from '../constants/post-mood';
import { PostMood } from '../models/post-mood.model';
import { PostAttachment } from '../models/post-attachment.model';
import { ToastService } from 'src/app/shared/services/toast.service';
import { ImageProcessingService } from 'src/app/shared/services/image-processing.service';
import { parseYoutubeId } from 'src/app/shared/utils/parse-link';
import { PostVideo } from '../models/post-media.model';
import { PostVideoComponent } from '../post-video/post-video.component';

@Component({
  selector: 'app-post-composer',
  imports: [IonicModule, SharedModule, PostVideoComponent],
  templateUrl: './post-composer.component.html',
  styleUrl: './post-composer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostComposerComponent {
  private readonly postsState = inject(PostsStateService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly imageProcessing = inject(ImageProcessingService);

  readonly userProf = input.required<UserClass>();
  readonly userProfiles = input.required<UserClass[]>();

  readonly showVideoInput = signal(false);
  readonly videoLink = signal('');
  readonly video = computed<PostVideo | null>(() => {
    const id = parseYoutubeId(this.videoLink());
    return id ? { provider: 'youtube', videoId: id } : null;
  });
  readonly videoLinkInvalid = computed(
    () => this.videoLink().trim().length > 0 && !this.video(),
  );

  readonly message = signal('');
  readonly publishing = signal(false);
  readonly error = signal<string | null>(null);
  readonly moods = POST_MOODS;
  readonly showMoodPicker = signal(false);
  readonly selectedMood = signal<PostMood | null>(null);
  readonly attachments = signal<PostAttachment[]>([]);
  readonly attachmentError = signal<string | null>(null);
  readonly maxImages = 3;
  private readonly maxFileSize = 10 * 1024 * 1024;
  private readonly allowedImageTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ];
  private attachmentId = 0;

  readonly canPublish = computed(
    () =>
      (this.message().trim().length >= 2 ||
        this.attachments().length > 0 ||
        this.video() !== null) &&
      !this.publishing() &&
      !this.videoLinkInvalid(),
  );

  async publishPost() {
    if (!this.canPublish()) return;
    this.publishing.set(true);
    this.error.set(null);

    try {
      await this.postsState.publishPost(
        this.message().trim(),
        this.selectedMood()?.id,
        this.userProf(),
        this.userProfiles(),
        this.attachments(),
        this.video(),
      );
      this.message.set('');
      this.selectedMood.set(null);
      this.removeMood();
      this.showMoodPicker.set(false);
      this.clearAttachments();
      this.removeVideo();
    } catch (err) {
      this.error.set('Failed to publish post.');
    } finally {
      this.publishing.set(false);
    }
  }

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.clearAttachments();
    });
  }

  toggleVideoInput(): void {
    if (this.showVideoInput()) {
      this.removeVideo();
    } else {
      this.showVideoInput.set(true);
    }
  }

  removeVideo(): void {
    this.videoLink.set('');
    this.showVideoInput.set(false);
  }

  toggleMoodPicker(): void {
    this.showMoodPicker.update(val => !val);
  }

  selectMood(mood: PostMood) {
    this.selectedMood.set(mood);
    this.showMoodPicker.set(false);
  }

  removeMood(): void {
    this.selectedMood.set(null);
  }

  onImagesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.attachmentError.set(null);
    for (const file of files) {
      if (this.attachments().length >= this.maxImages) {
        this.attachmentError.set('Maximum 3 images allowed.');
        this.toast.show(this.attachmentError() as string, 'error');
        break;
      }
      if (!this.allowedImageTypes.includes(file.type)) {
        this.attachmentError.set('Unsupported image format.');
        this.toast.show(this.attachmentError() as string, 'error');
        continue;
      }
      if (file.size > this.maxFileSize) {
        this.attachmentError.set('Maximum image size is 10 MB.');
        this.toast.show(this.attachmentError() as string, 'error');
        continue;
      }
      const attachment: PostAttachment = {
        id: String(++this.attachmentId),
        file: file,
        previewUrl: URL.createObjectURL(file),
      };
      this.attachments.update(attachments => [...attachments, attachment]);
    }
  }

  removeImage(id: string): void {
    const attachment = this.attachments().find(a => a.id === id);
    if (!attachment) return;
    URL.revokeObjectURL(attachment.previewUrl);
    this.attachments.update(attachments =>
      attachments.filter(item => item.id !== id),
    );
    if (this.showVideoInput()) this.showVideoInput.set(false);
    this.attachmentError.set(null);
  }

  clearAttachments(): void {
    this.attachments().forEach(a => URL.revokeObjectURL(a.previewUrl));
    this.attachments.set([]);
    this.attachmentError.set(null);
  }
}
