import { PostReaction } from '../post-reactions';
import { PostPicture, PostVideo } from './post-media.model';
interface Comment {
  uid: '';
  text: '';
}
export interface SharedWith {
  byWhoKey: string;
  friendUid: string;
  myKey: string;
  timeStamp: number;
}

export interface SharedPublicly {
  byWhoKey: string;
  timeStamp: number;
}

export class MyPost {
  id?: string;
  liked?: string[];
  comments?: Comment[];
  constructor(
    public fromPostId?: string,
    public seen?: boolean,
  ) {}
}

export class Post {
  id: string;
  ownerUid?: string;
  userKey: string;
  pictures?: PostPicture[];
  message?: string;
  timeStamp: number;
  newestTimeStamp?: number;
  timeString?: string;
  video?: PostVideo;
  commentsCount?: number;
  sharedPubliclyNewestTimeStamp?: number; // nyilvános újramegosztásokhoz
  isShared: string;
  reactions?: Record<string, PostReaction>;
  mood?: string;
  private: {
    isPrivate: boolean;
    sharedByKey?: string;
  };
  displayName: string;
  notSeen?: string[];
  comments?: Comment[];
  iFrame?: string;
  sharedWith?: SharedWith[];
  sharedPublicly?: SharedPublicly[]; // nyilvános újramegosztásokhoz
  userKeys?: string[];
  isSharedWithMe?: boolean;
  sharedPost?: SharedPost;
  sharesCount?: number;
  constructor() {
    this.id = '';
    this.userKey = '';
    this.timeStamp = 0;
    this.isShared = '';
    this.private = {
      isPrivate: false,
    };
    this.displayName = '';
  }
}

export interface SharedPost {
  id: string;
  ownerUid: string;
  userKey: string;
  displayName: string;
  message?: string;
  video?: PostVideo;
  pictures?: PostPicture[];
  iFrame?: string;
  timeStamp: number;
}
