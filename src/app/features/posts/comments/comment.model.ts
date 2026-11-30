export interface PostComment {
  id: string;
  postId: string;
  userId: string;
  text: string;
  timeStamp: number;
  editedAt?: number;
  parentCommentId: string | null;
  repliesCount: number;
  reactionsCount: number;
}
