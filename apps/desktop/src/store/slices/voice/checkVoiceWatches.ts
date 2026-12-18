import type { VoiceWatchRecord, WorkspaceId } from '@goodboy/types';
import type { PlanInputStep } from '../../../features/commands/plan';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { changedTextOf } from '../../../features/voice/watch/changedTextOf';
import { expiredTextOf } from '../../../features/voice/watch/expiredTextOf';
import { firedTextOf } from '../../../features/voice/watch/firedTextOf';
import { isWatchQuiet } from '../../../features/voice/watch/isWatchQuiet';
import { watchStateOf } from '../../../features/voice/watch/watchStateOf';
import type { GetFn, StartPlanParams } from './types';

type Deps = {
  readonly get: GetFn;
  readonly start: (params: StartPlanParams) => Promise<string>;
  readonly move: (params: MoveParams) => Promise<boolean>;
};

type MoveParams = {
  readonly id: string;
  readonly from: 'waiting';
  readonly to: 'fired' | 'expired';
};

type CheckParams = {
  readonly workspaceId: WorkspaceId;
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
  ({ get, start, move }: Deps) =>
  async ({ workspaceId, ports, now }: CheckParams): Promise<ReadonlyArray<string>> => {
    if (inFlight !== null) {
      isRerunWanted = true;
      return [];
    }
    const lines: Array<string> = [];
    const pass = async (): Promise<void> => {
      const waiting = Object.values(get().voiceWatches)
        .filter((watch) => watch.workspaceId === workspaceId && watch.state === 'waiting')
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
      for (const watch of waiting) {
        if (!isWatchQuiet({ state: get() })) {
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
          if (await move({ id: watch.id, from: 'waiting', to: 'expired' })) {
            const line = expiredTextOf({ condition: watch.condition });
            lines.push(line);
            await start({ ...base, utterance: line, steps: [] });
          }
          continue;
        }
        const read = watchStateOf({ state: get(), condition: watch.condition });
        if (!read.isMet) {
          continue;
        }
        if (!(await move({ id: watch.id, from: 'waiting', to: 'fired' }))) {
          continue;
        }
        const expected = watch.condition.expectedSha;
        const isChanged = expected !== null && read.headSha !== null && read.headSha !== expected;
        const line = isChanged
          ? changedTextOf({ condition: watch.condition })
          : firedTextOf({ condition: watch.condition, thenStep: watch.thenStep });
        lines.push(line);
        await start({
          ...base,
          utterance: line,
          steps: thenStepsOf({ watch }),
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
