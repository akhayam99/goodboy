import { patchHeard } from './patchHeard';
import type { GetFn, RunNearestParams, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const runNearest =
  ({ set, get }: Deps) =>
  async ({ heardId, commandId, ports }: RunNearestParams): Promise<string | null> => {
    const heard = get().voiceHeard;
    const near = heard?.nearest?.find((candidate) => candidate.commandId === commandId);
    if (heard === null || heard.id !== heardId || near === undefined) {
      return null;
    }
    patchHeard({ set, heardId, patch: { verdict: 'planned', nearest: [] } });
    return get().startPlan({
      utterance: heard.said,
      language: heard.language,
      source: heard.source,
      steps: [{ commandId: near.commandId, args: {} }],
      ports,
      workspaceId: ports.readWorkspace(),
    });
  };
