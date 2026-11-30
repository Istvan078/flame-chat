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
  const reactions: Record<string, PostReaction> = {};

  for (const uid of post.liked ?? []) {
    reactions[uid] = '👍';
  }

  return {
    ...reactions,
    ...post.reactions,
  };
}
