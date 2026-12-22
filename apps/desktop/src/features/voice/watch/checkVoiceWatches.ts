import type { VoiceWatchRecord } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { PlanInputStep } from '../../commands/plan';
import type { VoicePorts } from '../../commands/voicePorts';
import { voiceWorkspaceOf } from '../voiceWorkspaceOf';
import { changedTextOf } from './changedTextOf';
import { expiredTextOf } from './expiredTextOf';
import { firedTextOf } from './firedTextOf';
import { isWatchQuiet } from './isWatchQuiet';
import { tellWatch } from './tellWatch';
import { watchStateOf } from './watchStateOf';

type Deps = {
  readonly get: () => AppStore;
};

type CheckParams = {
  readonly ports: VoicePorts;
  readonly now: number;
};

type WatchParams = {
  readonly watch: VoiceWatchRecord;
};

const thenStepsOf = ({ watch }: WatchParams): ReadonlyArray<PlanInputStep> =>
  watch.thenStep === null
    ? []
    : [{ commandId: watch.thenStep.commandId, args: {}, resolved: watch.thenStep.args }];

let inFlight: Promise<void> | null = null;
let isRerunWanted = false;

export const checkVoiceWatches =
  ({ get }: Deps) =>
  async ({ ports, now }: CheckParams): Promise<ReadonlyArray<string>> => {
    if (inFlight !== null) {
      isRerunWanted = true;
      return [];
    }
    const lines: Array<string> = [];
    const pass = async (): Promise<void> => {
      const workspaceId = voiceWorkspaceOf({ state: get() });
      if (workspaceId === null) {
        return;
      }
      const waiting = Object.values(get().voiceWatches)
        .filter((watch) => watch.workspaceId === workspaceId && watch.state === 'waiting')
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      for (const watch of waiting) {
        const isStillInFront = voiceWorkspaceOf({ state: get() }) === workspaceId;
        if (!isStillInFront || !isWatchQuiet({ state: get() })) {
          return;
        }
        const base = {
          ports,
          workspaceId,
          origin: 'watch' as const,
          source: 'typed' as const,
          focus: [watch.condition.ref],
        };
        if (Date.parse(watch.expiresAt) <= now) {
          if (await get().moveVoiceWatchState({ id: watch.id, from: 'waiting', to: 'expired' })) {
            const line = expiredTextOf({ condition: watch.condition });
            lines.push(line);
            await tellWatch({ get, watch, plan: { ...base, utterance: line, steps: [] } });
          }
          continue;
        }
        const read = watchStateOf({ state: get(), condition: watch.condition });
        if (!read.isMet) {
          continue;
        }
        if (!(await get().moveVoiceWatchState({ id: watch.id, from: 'waiting', to: 'fired' }))) {
          continue;
        }
        const expected = watch.condition.expectedSha;
        const isChanged = expected !== null && read.headSha !== null && read.headSha !== expected;
        const line = isChanged
          ? changedTextOf({ condition: watch.condition })
          : firedTextOf({ condition: watch.condition, thenStep: watch.thenStep });
        lines.push(line);
        await tellWatch({
          get,
          watch,
          plan: { ...base, utterance: line, steps: thenStepsOf({ watch }) },
        });
      }
    };
    inFlight = pass();
    try {
      await inFlight;
      while (isRerunWanted) {
        isRerunWanted = false;
        inFlight = pass();
        await inFlight;
      }
    } finally {
      inFlight = null;
      isRerunWanted = false;
    }
    return lines;
  };
