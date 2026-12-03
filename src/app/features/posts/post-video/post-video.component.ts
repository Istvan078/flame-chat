import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { IonicModule } from 'src/app/shared/ionic.module';
import { PostVideo } from '../models/post-media.model';
import {
  youtubeEmbedUrl,
  youtubeThumbUrl,
} from 'src/app/shared/utils/parse-link';
import { SharedPost } from '../models/post.model';

@Component({
  selector: 'app-post-video',
  imports: [IonicModule],
  templateUrl: './post-video.component.html',
  styleUrl: './post-video.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostVideoComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly video = input.required<PostVideo>();
  readonly playing = signal(false);

  readonly isShared = input<SharedPost | undefined>();

  readonly thumbUrl = computed(() => youtubeThumbUrl(this.video().videoId));
  readonly embedUrl = computed(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(
      youtubeEmbedUrl(this.video().videoId),
    ),
  );

  play(): void {
    this.playing.set(true);
  }
}
