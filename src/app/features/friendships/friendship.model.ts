import { Timestamp } from 'firebase/firestore';

export type FriendshipStatus = 'pending' | 'accepted';

export interface FriendshipData {
  members: [string, string];
  requestedBy: string;
  status: FriendshipStatus;
  createdAt: Timestamp | null;
  acceptedAt?: Timestamp | null;
}

export interface Friendship extends FriendshipData {
  id: string;
}

export type FriendRelation = 'friend' | 'incoming' | 'outgoing';

export interface FriendSuggestion {
  uid: string;
  mutualCount: number;
}

export interface FriendSuggestionsData {
  items: FriendSuggestion[];
}
