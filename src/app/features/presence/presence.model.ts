export interface UserPresence {
  connections?: Record<string, true>;
}

export interface OnlineFriend {
  uid: string;
  displayName: string;
  profilePicture: string;
}

export type PresenceStatus = 'loading' | 'online' | 'offline' | 'unavailable';

export type ProfileCacheEntry =
  | { status: 'loading' }
  | { status: 'ready'; profile: OnlineFriend }
  | { status: 'missing' }
  | { status: 'error' };
