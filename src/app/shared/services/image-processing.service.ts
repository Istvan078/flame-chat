import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class ImageProcessingService {
  async resizeImage(
    file: File,
    maxWidth = 1280,
    maxHeight = 1280,
    quality = 0.8,
    maxBytes = 250 * 1024,
  ): Promise<Blob> {
    const imageUrl = URL.createObjectURL(file);

    try {
      const image = new Image();
      image.src = imageUrl;
      await image.decode();

      const scale = Math.min(
        maxWidth / image.naturalWidth,
        maxHeight / image.naturalHeight,
        1,
      );

      let width = Math.max(1, Math.round(image.naturalWidth * scale));
      let height = Math.max(1, Math.round(image.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');

      if (!ctx) {
        throw new Error('Canvas context is unavailable.');
      }

      const qualityLevels = [
        quality,
        ...[0.7, 0.6, 0.5].filter(val => val < quality),
      ];

      for (let attempt = 0; attempt < 5; attempt++) {
        canvas.width = width;
        canvas.height = height;

        ctx.drawImage(image, 0, 0, width, height);

        for (const currentQuality of qualityLevels) {
          const blob = await this.canvasToBlob(canvas, currentQuality);
          if (blob.size <= maxBytes) return blob;
        }

        width = Math.max(1, Math.floor(width * 0.8));
        height = Math.max(1, Math.floor(height * 0.8));
      }
      throw new Error('Could not compress image to the required size.');
    } finally {
      URL.revokeObjectURL(imageUrl);
    }
  }

  private canvasToBlob(
    canvas: HTMLCanvasElement,
    quality: number,
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        blob => {
          if (!blob) {
            reject(new Error('Image compression failed.'));
            return;
          }

          if (blob.type !== 'image/webp') {
            reject(new Error('WebP encoding is unavailable.'));
            return;
          }

          resolve(blob);
        },
        'image/webp',
        quality,
      );
    });
  }
}
