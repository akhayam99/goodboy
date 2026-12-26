import type { DiffThread } from '../components/DiffView/types';
import type { CommentTone } from './commentKinds';

type Params = {
  readonly thread: Pick<DiffThread, 'waiting' | 'work'>;
  readonly current: CommentTone;
};

export const commentToneOf = ({ thread, current }: Params): CommentTone => {
  if (current === 'warning' || (thread.waiting ?? null) !== null) {
    return 'warning';
  }
  return (thread.work ?? null) === null ? current : 'info';
};
