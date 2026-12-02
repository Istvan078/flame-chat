export interface PostPicture {
  url: string;
  name: string;
  storagePath?: string;
}

export interface YoutubeVideo {
  provider: 'youtube';
  videoId: string;
}

export type PostVideo = YoutubeVideo;
