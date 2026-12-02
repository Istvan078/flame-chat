import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import { PostPicture } from '../models/post-media.model';
import { IonicModule } from 'src/app/shared/ionic.module';
@Component({
  selector: 'app-post-gallery',
  imports: [IonicModule],
  templateUrl: './post-gallery.component.html',
  styleUrl: './post-gallery.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostGalleryComponent {
  readonly pictures = input.required<PostPicture[]>();
  readonly isSharedPostPic = input<boolean>(false);
  readonly visiblePictures = computed(() => this.pictures().slice(0, 3));
  readonly selectedPicture = computed(
    () => this.pictures()[this.selectedIndex()] ?? null,
  );

  readonly remainingCount = computed(() =>
    Math.max(0, this.pictures().length - 3),
  );
  readonly selectedIndex = signal(0);

  openPicture(i: number, dialog: HTMLDialogElement): void {
    this.selectedIndex.set(i);

    if (!dialog.open) dialog.showModal();
  }

  prevPicture(): void {
    this.selectedIndex.update(i => Math.max(0, i - 1));
  }

  nextPicture(): void {
    this.selectedIndex.update(i => Math.min(this.pictures().length - 1, i + 1));
  }
}
