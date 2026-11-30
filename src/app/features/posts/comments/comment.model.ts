import { PostReaction } from '../post-reactions';

export interface PostComment {
  id: string;
  postId: string;
  userId: string;
  text: string;
  timeStamp: number;
  editedAt?: number;
  deletedAt?: number;
  parentCommentId: string | null;
  repliesCount: number;
  reactionsCount: number;
  reactionCounts?: Partial<Record<PostReaction, number>>;
}
