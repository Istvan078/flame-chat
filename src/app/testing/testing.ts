//   async testImageCompression(): Promise<void> {
//     for (const attachment of this.attachments()) {
//       const compressed = await this.imageProcessing.resizeImage(
//         attachment.file,
//         1280,
//         1280,
//         0.8,
//         250 * 1024,
//       );

//       console.table({
//         originalSize: attachment.file.size,
//         compressedSize: compressed.size,
//         originalKB: (attachment.file.size / 1024).toFixed(2),
//         compressedKB: (compressed.size / 1024).toFixed(2),
//         withinLimit: compressed.size <= 250 * 1024,
//         originalType: attachment.file.type,
//         compressedType: compressed.type,
//         reduction: `${(1 - compressed.size / attachment.file.size) * 100}%`,
//       });
//     }
//   }
