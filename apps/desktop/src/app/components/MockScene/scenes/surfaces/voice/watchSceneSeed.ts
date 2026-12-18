import type { VoiceWatchRecord } from '@goodboy/types';
import type { Plan } from '../../../../../../features/commands/plan';
import { turnEntryOf } from '../../../../../../features/voice/turnEntryOf';
import { turnsStateOf } from '../../../../../../features/voice/turnsStateOf';
import { useAppStore } from '../../../../../../store';
import { WORKSPACE_ID } from '../../BoardScene';

export type WatchSceneVariant = 'turn' | 'list';

type VariantParams = {
  readonly variant: WatchSceneVariant;
};

export const WATCH_TURN_ID = 'watch-turn';
export const WATCH_PLAN_ID = 'watch-plan';

const HOUR = 60 * 60 * 1000;
const MERGE_TEXT = 'Merge payments-api #318 with a squash into main';
const FIRED_LINE = 'Checks of #318 passed. You asked me to merge it then.';

type WatchParams = {
  readonly id: string;
  readonly kind: string;
  readonly refKind: string;
  readonly refId: string;
  readonly label: string;
  readonly hoursAgo: number;
  readonly isMerge: boolean;
};

const watchOf = ({
  id,
  kind,
  refKind,
  refId,
  label,
  hoursAgo,
  isMerge,
}: WatchParams): VoiceWatchRecord => {
  const now = Date.now();
  return {
    id,
    turnId: 'turn-earlier',
    workspaceId: WORKSPACE_ID,
    condition: { kind, ref: { kind: refKind, id: refId, label }, expectedSha: 'a1b2c3d' },
    thenStep: isMerge
      ? {
          commandId: 'pullRequest.merge',
          args: { pullRequest: { repo: 'payments-api', number: 318 } },
        }
      : null,
    state: 'waiting',
    expiresAt: new Date(now + (24 - hoursAgo) * HOUR).toISOString(),
    createdAt: new Date(now - hoursAgo * HOUR).toISOString(),
  };
};

const planOf = (): Plan => ({
  id: WATCH_PLAN_ID,
  utterance: FIRED_LINE,
  language: null,
  source: 'typed',
  status: 'needs',
  screen: { sessionId: null },
  steps: [
    {
      index: 0,
      commandId: 'pullRequest.merge',
      raw: {},
      status: 'needs',
      describe: MERGE_TEXT,
      resolved: null,
      picked: {},
      pending: { kind: 'confirm', text: MERGE_TEXT, verb: 'Merge #318' },
      isConfirmed: false,
      outcome: null,
      reason: null,
      undoId: null,
      inverse: null,
      seen: null,
    },
  ],
});

export const installWatchScene = ({ variant }: VariantParams): void => {
  const watches = [
    watchOf({
      id: 'watch-ci',
      kind: 'checksPassed',
      refKind: 'pullRequest',
      refId: 'payments-api#318',
      label: '#318',
      hoursAgo: 1,
      isMerge: true,
    }),
    watchOf({
      id: 'watch-agent',
      kind: 'agentFinished',
      refKind: 'agent',
      refId: 'agent-planner',
      label: 'The Planner',
      hoursAgo: 3,
      isMerge: false,
    }),
  ];
  const record = Object.fromEntries(watches.map((watch) => [watch.id, watch]));
  if (variant === 'list') {
    useAppStore.setState({ voiceWatches: record, hasVoiceWatchesLoaded: true, voicePlan: null });
    return;
  }
  const turn = turnEntryOf({
    id: WATCH_TURN_ID,
    said: FIRED_LINE,
    source: 'typed',
    origin: 'watch',
    outcome: 'Waiting for your yes',
    status: 'running',
    steps: [],
    place: { label: 'Tasks', refs: [] },
    createdAt: new Date().toISOString(),
  });
  useAppStore.setState({
    ...turnsStateOf({ entries: [turn] }),
    voiceWatches: record,
    hasVoiceWatchesLoaded: true,
    voicePlan: planOf(),
  });
};
