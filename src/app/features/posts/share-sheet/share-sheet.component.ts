import {
  ChangeDetectionStrategy,
  Component,
  inject,
  Input,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalController, IonIcon } from '@ionic/angular';
import { Post } from '../models/post.model';
import { DatePipe } from '@angular/common';
import {
  parseYoutubeId,
  youtubeThumbUrl,
} from 'src/app/shared/utils/parse-link';

interface SharePreview {
  url: string;
  isVideo: boolean;
}

@Component({
  selector: 'app-share-sheet',
  imports: [IonIcon, FormsModule, DatePipe],
  templateUrl: './share-sheet.component.html',
  styleUrls: ['./share-sheet.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShareSheetComponent implements OnInit {
  private readonly modalCtrl = inject(ModalController);

  @Input({ required: true }) post!: Post;

  message = '';
  preview: SharePreview | null = null;

  get source() {
    return this.post.sharedPost ?? this.post;
  }

  ngOnInit(): void {
    const src = this.source;
    const picture = src.pictures?.[0];
    if (picture) {
      this.preview = { url: picture.url, isVideo: false };
      return;
    }
    const videoId = src.video?.videoId ?? parseYoutubeId(src.iFrame ?? '');
    if (videoId) {
      this.preview = { url: youtubeThumbUrl(videoId), isVideo: true };
    }
  }

  cancel() {
    return this.modalCtrl.dismiss(undefined, 'cancel');
  }

  confirm() {
    return this.modalCtrl.dismiss({ message: this.message.trim() }, 'confirm');
  }
}
