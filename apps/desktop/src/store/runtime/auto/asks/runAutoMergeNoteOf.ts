import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { AgentVerbContext } from '../verbContext';
import type { RunMerge } from './runMergeOf';

export const AUTO_MERGE_ON = 'It merges once reviews and checks pass.';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly merge: RunMerge;
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly number: number;
  readonly sha: string;
};

type OffParams = {
  readonly reason: string;
};

const offNote = ({ reason }: OffParams): string => `It does not merge by itself: ${reason}`;

export const runAutoMergeNoteOf = async ({
  ctx,
  merge,
  sessionId,
  mountId,
  number,
  sha,
}: Params): Promise<string | null> => {
  if (merge.kind === 'off') {
    return merge.note;
  }
  try {
    const outcome = await ctx.ports.turnOnAutoMerge({
      sessionId,
      mountId,
      number,
      method: merge.method,
      sha,
    });
    return outcome.kind === 'on' ? AUTO_MERGE_ON : offNote({ reason: outcome.message });
  } catch (error) {
    return offNote({ reason: formatError(error) });
  }
};
