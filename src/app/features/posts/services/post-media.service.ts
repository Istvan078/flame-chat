import {
  EnvironmentInjector,
  inject,
  Injectable,
  runInInjectionContext,
} from '@angular/core';
import { AngularFireStorage } from '@angular/fire/compat/storage';
import { ImageProcessingService } from 'src/app/shared/services/image-processing.service';
import { PostAttachment } from '../models/post-attachment.model';
import { PostPicture } from '../models/post-media.model';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class PostMediaService {
  private readonly storage = inject(AngularFireStorage);
  private readonly injector = inject(EnvironmentInjector);
  private readonly imageProcessing = inject(ImageProcessingService);

  private readonly maxImages = 3;
  private readonly maxBytes = 250 * 1024;

  async uploadImages(
    attachments: readonly PostAttachment[],
    uid: string,
    postId: string,
  ) {
    if (attachments.length > this.maxImages)
      throw new Error('Too many images.');

    const pictures: PostPicture[] = [];
    const uploadedPaths: string[] = [];

    try {
      for (const [index, attachment] of attachments.entries()) {
        const compressed = await this.imageProcessing.resizeImage(
          attachment.file,
          1280,
          1280,
          0.8,
          this.maxBytes,
        );
        if (compressed.type !== 'image/webp' || compressed.size > this.maxBytes)
          throw new Error('Invalid compressed image.');
        const name = `${index}.webp`;
        const path = `public-posts/${uid}/${postId}/${name}`;

        await runInInjectionContext(this.injector, () =>
          this.storage.upload(path, compressed, { contentType: 'image/webp' }),
        );

        uploadedPaths.push(path);

        const url = await runInInjectionContext(this.injector, () =>
          firstValueFrom(this.storage.ref(path).getDownloadURL()),
        );

        pictures.push({
          name,
          url,
          storagePath: path,
        });
      }
      return pictures;
    } catch (err) {
      await this.deleteImages(uploadedPaths);
      throw err;
    }
  }

  async deleteImages(paths: readonly string[]): Promise<void> {
    const results = await Promise.allSettled(
      paths.map(path =>
        runInInjectionContext(this.injector, () =>
          firstValueFrom(this.storage.ref(path).delete()),
        ),
      ),
    );

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        throw new Error(
          'Failed to delete image: ' + paths[index] + ' ' + result.reason,
        );
      }
    });
  }
}
