import type { VoiceWatchRecord } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { voiceWorkspaceOf } from '../voiceWorkspaceOf';
import { awayPullRequestSnapshotOf } from './awayPullRequestSnapshotOf';
import { changedTextOf } from './changedTextOf';
import { expiredTextOf } from './expiredTextOf';
import { firedTextOf } from './firedTextOf';
import { isWatchElsewhere } from './isWatchElsewhere';
import { pullRequestWatchKindOf } from './pullRequestWatchKind';
import { pullRequestWatchReadOf } from './pullRequestWatchReadOf';

type Deps = {
  readonly get: () => AppStore;
};

type CheckParams = {
  readonly now: number;
};

type WatchParams = Deps & {
  readonly watch: VoiceWatchRecord;
};

type EndParams = WatchParams & {
  readonly to: 'fired' | 'expired';
  readonly line: string;
};

const heldLines = new Set<string>();

const isAway = ({ get, watch }: WatchParams): boolean => {
  const state = get();
  return (
    state.voiceWatches[watch.id]?.state === 'waiting' &&
    watch.workspaceId !== voiceWorkspaceOf({ state }) &&
    !isWatchElsewhere({ state, watch })
  );
};

const endWatch = async ({ get, watch, to, line }: EndParams): Promise<string | null> => {
  if (!(await get().moveVoiceWatchState({ id: watch.id, from: 'waiting', to }))) {
    return null;
  }
  await get().writeWatchTurn({ watch, line, isTold: true });
  return line;
};

const metLineOf = async ({ get, watch }: WatchParams): Promise<string | null> => {
  const { condition, thenStep } = watch;
  const kind = pullRequestWatchKindOf({ value: condition.kind });
  if (kind === null || heldLines.has(watch.id)) {
    return null;
  }
  const read = pullRequestWatchReadOf({
    kind,
    snapshot: await awayPullRequestSnapshotOf({ watch }),
  });
  if (!read.isMet || !isAway({ get, watch })) {
    return null;
  }
  if (thenStep !== null) {
    heldLines.add(watch.id);
    return `${firedTextOf({ condition, thenStep })} Open its workspace to answer.`;
  }
  const expected = condition.expectedSha;
  const isChanged = expected !== null && read.headSha !== null && read.headSha !== expected;
  const line = isChanged ? changedTextOf({ condition }) : firedTextOf({ condition, thenStep });
  return endWatch({ get, watch, to: 'fired', line });
};

let inFlight: Promise<ReadonlyArray<string>> | null = null;

export const checkAwayWatches =
  ({ get }: Deps) =>
  async ({ now }: CheckParams): Promise<ReadonlyArray<string>> => {
    if (inFlight !== null) {
      return [];
    }
    const pass = async (): Promise<ReadonlyArray<string>> => {
      const lines: Array<string> = [];
      for (const watch of Object.values(get().voiceWatches)) {
        if (!isAway({ get, watch })) {
          continue;
        }
        const isExpired = Date.parse(watch.expiresAt) <= now;
        const line = isExpired
          ? await endWatch({
              get,
              watch,
              to: 'expired',
              line: expiredTextOf({ condition: watch.condition }),
            })
          : await metLineOf({ get, watch });
        if (line !== null) {
          lines.push(line);
        }
      }
      return lines;
    };
    inFlight = pass();
    try {
      return await inFlight;
    } finally {
      inFlight = null;
    }
  };
