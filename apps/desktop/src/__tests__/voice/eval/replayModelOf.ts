import type { EvalModel, ReplayFile } from './loopEvalTypes';

type Params = {
  readonly replay: ReplayFile;
  readonly caseId: string;
};

export const replayModelOf = ({ replay, caseId }: Params): EvalModel => {
  const turns = replay.turns[caseId];
  let next = 0;
  return async () => {
    const raw = turns?.[next];
    if (raw === undefined) {
      throw new Error(`no recorded turn ${next + 1} for ${caseId}`);
    }
    next += 1;
    return raw;
  };
};
