import type { WorkspaceId } from '@goodboy/types';
import type { EndParams, SaveParams } from '../../../../features/voice/loop/loopRunTypes';
import { endTextOf } from '../../../../features/voice/loop/endTextOf';
import { loopTurnOf } from '../../../../features/voice/loop/loopTurnOf';
import { privateReadsIn } from '../../../../features/voice/privateReads/privateReadsIn';
import { keptTurnOf } from '../../../../features/voice/thread/keptTurnOf';
import { turnMemoryOf } from '../../../../features/voice/thread/turnMemoryOf';
import { addLoopItems } from './addLoopItems';
import { patchLoop } from './patchLoop';
import type { VoiceTurnEntry } from '../state';
import { syncPlanHistory } from '../syncPlanHistory';
import type { GetFn, LoopParams, SetFn } from '../types';
import { writeTurn } from '../writeTurn';

type LoopFacts = {
  readonly planId: string | null;
  readonly shown: string;
  readonly isTainted: boolean;
};

type Deps = Pick<LoopParams, 'heardId' | 'language' | 'ports' | 'source'> & {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly isCurrent: () => boolean;
  readonly workspaceId: WorkspaceId | null;
  readonly meta: Pick<VoiceTurnEntry, 'threadId' | 'workspaceId' | 'place'>;
  readonly factsOf: () => LoopFacts;
  readonly onEnd: () => void;
};

type LoopRecord = {
  readonly save: (params: SaveParams) => Promise<void>;
  readonly end: (params: EndParams) => Promise<void>;
};

export const createLoopRecord = ({
  set,
  get,
  isCurrent,
  heardId,
  language,
  ports,
  source,
  workspaceId,
  meta,
  factsOf,
  onEnd,
}: Deps): LoopRecord => {
  const loopItems = () => {
    const loop = get().voiceLoop;
    return loop !== null && loop.id === heardId ? loop.items : null;
  };

  const save = async ({ status, outcome }: SaveParams): Promise<void> => {
    if (!isCurrent()) {
      return;
    }
    const { planId, shown, isTainted } = factsOf();
    const plan = planId === null ? null : get().voicePlan;
    if (plan !== null && plan.id === planId) {
      await syncPlanHistory({ set, get, planId: plan.id });
      return;
    }
    const previous = get().voiceTurns[heardId];
    await writeTurn({
      set,
      get,
      entry: loopTurnOf({
        id: heardId,
        said: shown,
        source,
        language,
        outcome: outcome ?? previous?.outcome ?? '',
        status,
        createdAt: previous?.createdAt ?? new Date().toISOString(),
        meta,
        isTainted,
        items: loopItems() ?? previous?.items ?? [],
      }),
    });
  };

  const end = async ({
    status,
    text,
    outcome,
    headline,
    refs,
    asked,
  }: EndParams): Promise<void> => {
    onEnd();
    const { planId, shown, isTainted } = factsOf();
    const plan = planId === null ? null : get().voicePlan;
    const isStopped = status === 'failed' && plan !== null && text !== endTextOf({ plan });
    if (text !== null) {
      addLoopItems({
        set,
        loopId: heardId,
        items: [{ kind: 'end', text, ...(isStopped && { isStopped }) }],
      });
    }
    patchLoop({ set, loopId: heardId, patch: { status } });
    const items = loopItems() ?? [];
    await save({ status: status === 'failed' ? 'failed' : 'done', outcome });
    if (workspaceId === null || meta.threadId === null) {
      return;
    }
    await get().recordVoiceTurn({
      workspaceId,
      threadId: meta.threadId,
      turn: keptTurnOf({
        plan,
        reads: privateReadsIn({ items }),
        turn: {
          id: planId ?? heardId,
          said: shown,
          headline,
          isTainted,
          outcome,
          refs: plan === null ? (refs ?? []) : ports.focusOf({ plan, state: get() }),
          ...(asked === undefined ? {} : { asked: { ...asked, picked: null } }),
          ...turnMemoryOf({ items, plan }),
        },
      }),
    });
  };

  return { save, end };
};
