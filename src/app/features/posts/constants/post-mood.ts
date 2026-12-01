import { PostMood } from '../models/post-mood.model';
import { Post } from '../models/post.model';

export const POST_MOODS: readonly PostMood[] = [
  { id: 'happy', emoji: '😊', label: 'Happy' },
  { id: 'passionate', emoji: '🔥', label: 'Passionate' },
  { id: 'loved', emoji: '🥰', label: 'Loved' },
  { id: 'cool', emoji: '😎', label: 'Cool' },
  { id: 'relaxed', emoji: '😌', label: 'Relaxed' },
  { id: 'excited', emoji: '🤩', label: 'Excited' },
  { id: 'motivated', emoji: '💪', label: 'Motivated' },
  { id: 'grateful', emoji: '🙏', label: 'Grateful' },
  { id: 'tired', emoji: '😴', label: 'Tired' },
  { id: 'sad', emoji: '😢', label: 'Sad' },
  { id: 'angry', emoji: '😠', label: 'Angry' },
  { id: 'confused', emoji: '😕', label: 'Confused' },
  { id: 'celebrating', emoji: '🥳', label: 'Celebrating' },
  { id: 'thoughtful', emoji: '🤔', label: 'Thoughtful' },
  { id: 'blessed', emoji: '😇', label: 'Blessed' },
  { id: 'neutral', emoji: '😐', label: 'Neutral' },
];

export function getPostMood(post: Post) {
  const postMood = POST_MOODS.find(mood => mood.id === post.mood);
  return postMood ? postMood : null;
}
