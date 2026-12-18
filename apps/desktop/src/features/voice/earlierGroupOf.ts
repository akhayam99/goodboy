import type { VoiceTurnEntry } from '../../store/slices/voice/state';
import { dayKeyOf } from './dayKeyOf';

type Params = {
  readonly turn: VoiceTurnEntry | undefined;
};

export const BEFORE_GROUP = 'before';

export const earlierGroupOf = ({ turn }: Params): string | null => {
  if (turn === undefined) {
    return null;
  }
  return turn.workspaceId === null ? BEFORE_GROUP : dayKeyOf({ at: turn.createdAt });
};
