import type { Blocked } from '../blocked';
import { openKindSaidOf, type OpenKind } from '../openKindSaidOf';

type Params = {
  readonly about: string;
  readonly said: string | undefined;
  readonly ending: string;
  readonly isAnywhere?: boolean;
};

const WORDS: Readonly<Record<OpenKind, string>> = { thread: 'a Slack thread', mail: 'a mail' };

export const otherKindOf = ({
  about,
  said,
  ending,
  isAnywhere = false,
}: Params): Blocked | null => {
  const open: OpenKind = about.startsWith('thread:') ? 'thread' : 'mail';
  const named = said === undefined ? null : openKindSaidOf({ said, isAnywhere });
  if (named === null || named === open) {
    return null;
  }
  const opened = WORDS[open];
  return {
    reason: `${opened.charAt(0).toUpperCase()}${opened.slice(1)} is open, not ${WORDS[named]}, so ${ending}.`,
  };
};
