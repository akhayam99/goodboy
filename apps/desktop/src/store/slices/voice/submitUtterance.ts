import { controlOf } from '../../../features/commands/controlOf';
import { routeUtterance } from '../../../features/commands/fastLane/routeUtterance';
import { NOT_UNDERSTOOD } from '../../../features/voice/historyOutcomeOf';
import { patchHeard } from './patchHeard';
import type { GetFn, SetFn, SubmitUtteranceParams, SubmitVerdict } from './types';
import { writeHistory } from './writeHistory';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const submitUtterance =
  ({ set, get }: Deps) =>
  async ({
    text,
    language,
    source,
    isFloating = false,
    ports,
  }: SubmitUtteranceParams): Promise<SubmitVerdict> => {
    const said = text.trim();
    if (said === '') {
      return 'empty';
    }
    const heardId = crypto.randomUUID();
    const captureId = source === 'voice' ? (get().voiceHeard?.captureId ?? null) : null;
    get().voiceShowHeard({
      isFloating,
      heard: {
        id: heardId,
        captureId,
        said,
        partial: '',
        source,
        language,
        verdict: 'working',
        error: null,
      },
    });
    const control = controlOf({ text: said, commands: ports.commands });
    if (control !== null && (await get().runControl({ control, ports }))) {
      patchHeard({ set, heardId, patch: { verdict: 'planned' } });
      return 'planned';
    }
    const steps = await routeUtterance({ text: said, language, ports });
    if (get().voiceHeard?.id !== heardId) {
      return 'empty';
    }
    const open = get().voicePlan;
    if (open !== null && (open.status === 'running' || open.status === 'needs')) {
      await get().cancelPlan({ planId: open.id });
    }
    if (steps === null || steps.length === 0) {
      set({ voicePlan: null });
      await writeHistory({
        set,
        get,
        entry: {
          id: heardId,
          said,
          language,
          source,
          outcome: NOT_UNDERSTOOD,
          status: 'failed',
          steps: [],
          createdAt: new Date().toISOString(),
        },
      });
      patchHeard({ set, heardId, patch: { verdict: 'notUnderstood' } });
      return 'notUnderstood';
    }
    patchHeard({ set, heardId, patch: { verdict: 'planned' } });
    await get().startPlan({ utterance: said, language, source, steps, ports });
    return 'planned';
  };
