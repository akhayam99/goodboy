import type { PrMergeMethod, SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { AgentVerbContext } from '../verbContext';

export const AUTO_MERGE_ON = 'It merges once reviews and checks pass.';

type Params = {
  readonly ctx: AgentVerbContext;
  readonly method: PrMergeMethod;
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
  method,
  sessionId,
  mountId,
  number,
  sha,
}: Params): Promise<string> => {
  try {
    const outcome = await ctx.ports.turnOnAutoMerge({
      sessionId,
      mountId,
      number,
      method,
      sha,
    });
    return outcome.kind === 'on' ? AUTO_MERGE_ON : offNote({ reason: outcome.message });
  } catch (error) {
    return offNote({ reason: formatError(error) });
  }
};
