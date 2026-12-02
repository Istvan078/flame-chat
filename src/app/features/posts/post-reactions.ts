import { Post } from './models/post.model';

export const POST_REACTIONS = [
  '👍',
  '❤️',
  '😂',
  '😍',
  '🔥',
  '😮',
  '😢',
  '😡',
  '👏',
  '🎉',
  '🤗',
  '🙏',
  '😁',
  '💯',
  '😎',
  '💔',
  '🥰',
  '🤔',
  '🙌',
  '😄',
  '🙂',
] as const;

export type PostReaction = (typeof POST_REACTIONS)[number];

export function getPostReactions(post: Post): Record<string, PostReaction> {
  return post.reactions ?? {};
}
