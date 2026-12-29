import type { TeamMark } from '@goodboy/types';
import type { TeamThreadMarks } from './teamRowTypes';

type Params = {
  readonly marks: ReadonlyArray<TeamMark>;
};

type KeyParams = {
  readonly channelId: string;
  readonly threadTs: string;
};

type MarksLookup = (params: KeyParams) => TeamThreadMarks;

const NO_MARKS: TeamThreadMarks = { seen: null, done: null, later: null };

const threadKeyOf = ({ channelId, threadTs }: KeyParams): string => `${channelId}:${threadTs}`;

export const teamMarksByThread = ({ marks }: Params): MarksLookup => {
  const byThread = new Map<string, TeamThreadMarks>();
  marks.forEach((mark) => {
    if (mark.kind === 'waiting') {
      return;
    }
    const key = threadKeyOf(mark);
    byThread.set(key, { ...(byThread.get(key) ?? NO_MARKS), [mark.kind]: mark });
  });
  return (thread) => byThread.get(threadKeyOf(thread)) ?? NO_MARKS;
};
