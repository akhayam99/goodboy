import type {
  Plan,
  PlanStep,
  PendingStep,
  StepStatus,
} from '../../../../../../features/commands/plan';
import { historyEntryOf } from '../../../../../../features/voice/historyEntryOf';
import { turnEntryOf } from '../../../../../../features/voice/turnEntryOf';
import { turnsStateOf } from '../../../../../../features/voice/turnsStateOf';
import { useAppStore } from '../../../../../../store';
import { WORKSPACE_ID } from '../../BoardScene';
import { topicsSeedOf } from './voiceTopicsSeed';
import type {
  VoiceHeard,
  VoiceTurnEntry,
  VoiceMic,
} from '../../../../../../store/slices/voice/state';

export type VoiceSceneVariant =
  | 'idle'
  | 'listening'
  | 'glyphs'
  | 'understood'
  | 'clarify'
  | 'confirm'
  | 'running'
  | 'done'
  | 'undone'
  | 'failed'
  | 'history'
  | 'blocked'
  | 'downloading'
  | 'typed'
  | 'topics';

type StepParams = {
  readonly index: number;
  readonly commandId: string;
  readonly describe: string;
  readonly status: StepStatus;
  readonly pending?: PendingStep | null;
  readonly reason?: string | null;
};

type PlanParams = {
  readonly id: string;
  readonly utterance: string;
  readonly status: Plan['status'];
  readonly steps: ReadonlyArray<PlanStep>;
  readonly language?: string | null;
  readonly source?: Plan['source'];
};

type HeardParams = {
  readonly verdict: VoiceHeard['verdict'];
  readonly said: string;
  readonly pendingWords?: number;
};

type MinutesParams = {
  readonly minutes: number;
};

type Seed = {
  readonly voiceMic: VoiceMic;
  readonly voicePlan: Plan | null;
  readonly entries: ReadonlyArray<VoiceTurnEntry>;
  readonly voiceHeard: VoiceHeard | null;
  readonly voiceLevel?: number;
};

type VariantParams = {
  readonly variant: VoiceSceneVariant;
};

const stepOf = ({
  index,
  commandId,
  describe,
  status,
  pending = null,
  reason = null,
}: StepParams): PlanStep => ({
  index,
  commandId,
  raw: {},
  status,
  describe,
  resolved: null,
  picked: {},
  pending,
  isConfirmed: false,
  outcome: null,
  reason,
  undoId: null,
  inverse: null,
  seen: null,
});

const planOf = ({
  id,
  utterance,
  status,
  steps,
  language = 'it',
  source = 'voice',
}: PlanParams): Plan => ({
  id,
  utterance,
  language,
  source,
  status,
  screen: { sessionId: null },
  steps,
});

const heardOf = ({ verdict, said, pendingWords = 0 }: HeardParams): VoiceHeard => ({
  id: 'heard-scene',
  captureId: 'capture-scene',
  said,
  pendingWords,
  source: 'voice',
  language: 'it',
  verdict,
  error: null,
});

const minutesAgo = ({ minutes }: MinutesParams): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();

const ROUNDING = 'apri la sessione del rounding drift e lancia i test';
const MERGE = 'merge payments-api#318 when checks pass';
const LIGHT = 'switch to light theme';

type RoundingParams = {
  readonly open: StepStatus;
  readonly test: StepStatus;
  readonly status: Plan['status'];
};

type EntryParams = {
  readonly status: 'done' | 'undone';
};

const roundingPlan = ({ open, test, status }: RoundingParams): Plan =>
  planOf({
    id: 'plan-rounding',
    utterance: ROUNDING,
    status,
    steps: [
      stepOf({
        index: 0,
        commandId: 'session.open',
        describe: 'Open the session Fix the rounding drift',
        status: open,
      }),
      stepOf({
        index: 1,
        commandId: 'terminal.run',
        describe: 'Run pnpm test in ledger-core',
        status: test,
      }),
    ],
  });

const EARLIER: ReadonlyArray<VoiceTurnEntry> = [
  turnEntryOf({
    id: 'history-archive',
    said: 'archive the finished notify-relay sessions',
    languages: ['en'],
    source: 'voice',
    outcome: '3 steps done',
    status: 'done',
    steps: [
      {
        index: 0,
        commandId: 'session.archive',
        text: 'Archive Retry the webhook',
        status: 'done',
        reason: null,
        touched: [],
        inverse: { commandId: 'session.restore', args: {} },
        undoId: null,
      },
    ],
    createdAt: minutesAgo({ minutes: 12 }),
  }),
  turnEntryOf({
    id: 'history-merge',
    said: MERGE,
    languages: ['en'],
    source: 'voice',
    outcome: 'Stopped at step 1: you cancelled the merge',
    status: 'cancelled',
    steps: [],
    createdAt: minutesAgo({ minutes: 34 }),
  }),
  turnEntryOf({
    id: 'history-dark',
    said: 'passa al tema scuro',
    languages: ['it'],
    source: 'voice',
    outcome: 'Theme restored',
    status: 'undone',
    steps: [
      {
        index: 0,
        commandId: 'theme.set',
        text: 'Switch to the dark theme',
        status: 'undone',
        reason: null,
        touched: [{ kind: 'setting', id: 'theme' }],
        inverse: null,
        undoId: null,
      },
    ],
    createdAt: minutesAgo({ minutes: 58 }),
  }),
  turnEntryOf({
    id: 'history-tests',
    said: 'lancia pnpm test in ledger-core',
    languages: ['it'],
    source: 'typed',
    outcome: '1 step done',
    status: 'done',
    steps: [],
    createdAt: minutesAgo({ minutes: 95 }),
  }),
];

const mergeArchivePlan = ({ status }: EntryParams): Plan => {
  const isUndone = status === 'undone';
  return planOf({
    id: 'plan-merge-archive',
    utterance: 'merge payments-api#318 and archive the webhook session',
    language: 'en',
    status: 'done',
    steps: [
      {
        ...stepOf({
          index: 0,
          commandId: 'pullRequest.merge',
          describe: 'Merge payments-api#318',
          status: 'done',
        }),
        outcome: { isOk: true, touched: [{ kind: 'pullRequest', id: 'payments-api#318' }] },
        keptNoun: 'merge',
      },
      {
        ...stepOf({
          index: 1,
          commandId: 'session.archive',
          describe: 'Archive Retry the webhook',
          status: isUndone ? 'undone' : 'done',
        }),
        outcome: { isOk: true, touched: [{ kind: 'session', id: 'session-a' }] },
        inverse: isUndone ? null : { commandId: 'session.restore', args: {} },
        restoredText: 'Session restored',
      },
    ],
  });
};

const doneEntry = ({ status }: EntryParams): VoiceTurnEntry =>
  historyEntryOf({ plan: mergeArchivePlan({ status }), createdAt: minutesAgo({ minutes: 1 }) });

const CLARIFY: PendingStep = {
  kind: 'clarify',
  question: 'Which webhook session?',
  argName: 'sessionId',
  candidates: [
    {
      label: 'Retry the webhook in payments-api',
      detail: 'payments-api · 2h ago',
      value: 'session-a',
    },
    {
      label: 'Webhook signatures for notify-relay',
      detail: 'notify-relay · 1d ago',
      value: 'session-b',
    },
  ],
};

const CONFIRM: PendingStep = {
  kind: 'confirm',
  text: 'Merge payments-api#318 into main? Checks passed 4 minutes ago.',
  verb: 'Merge',
};

const IDLE: Seed = { voiceMic: 'ready', voicePlan: null, entries: [], voiceHeard: null };

const seedOf = ({ variant }: VariantParams): Seed => {
  if (variant === 'listening') {
    return {
      ...IDLE,
      voiceMic: 'listening',
      voiceLevel: 0.6,
      voiceHeard: heardOf({
        verdict: 'listening',
        said: 'apri la sessione del',
        pendingWords: 2,
      }),
    };
  }
  if (variant === 'glyphs') {
    return {
      ...IDLE,
      voiceMic: 'listening',
      voiceLevel: 0.7,
      voiceHeard: heardOf({
        verdict: 'listening',
        said: 'apri la sessione di payments-api',
        pendingWords: 4,
      }),
    };
  }
  if (variant === 'understood') {
    return {
      ...IDLE,
      voiceMic: 'working',
      voicePlan: roundingPlan({ open: 'waiting', test: 'waiting', status: 'running' }),
      voiceHeard: heardOf({ verdict: 'planned', said: ROUNDING }),
    };
  }
  if (variant === 'clarify') {
    return {
      ...IDLE,
      voicePlan: planOf({
        id: 'plan-webhook',
        utterance: 'archivia la sessione del webhook',
        status: 'needs',
        steps: [
          stepOf({
            index: 0,
            commandId: 'session.archive',
            describe: 'Archive the webhook session',
            status: 'needs',
            pending: CLARIFY,
          }),
        ],
      }),
    };
  }
  if (variant === 'confirm') {
    return {
      ...IDLE,
      voicePlan: planOf({
        id: 'plan-merge',
        utterance: MERGE,
        language: 'en',
        status: 'needs',
        steps: [
          stepOf({
            index: 0,
            commandId: 'pullRequest.merge',
            describe: 'Merge payments-api#318',
            status: 'needs',
            pending: CONFIRM,
          }),
          stepOf({
            index: 1,
            commandId: 'session.archive',
            describe: 'Archive Retry the webhook',
            status: 'waiting',
          }),
        ],
      }),
    };
  }
  if (variant === 'running') {
    return {
      ...IDLE,
      voiceMic: 'working',
      voicePlan: roundingPlan({ open: 'done', test: 'running', status: 'running' }),
    };
  }
  if (variant === 'done') {
    return {
      ...IDLE,
      voicePlan: mergeArchivePlan({ status: 'done' }),
      entries: [doneEntry({ status: 'done' }), ...EARLIER],
    };
  }
  if (variant === 'undone') {
    return {
      ...IDLE,
      voicePlan: mergeArchivePlan({ status: 'undone' }),
      entries: [doneEntry({ status: 'undone' }), ...EARLIER],
    };
  }
  if (variant === 'failed') {
    return {
      ...IDLE,
      voicePlan: planOf({
        id: 'plan-merge',
        utterance: MERGE,
        language: 'en',
        status: 'failed',
        steps: [
          stepOf({
            index: 0,
            commandId: 'pullRequest.merge',
            describe: 'Merge payments-api#318',
            status: 'failed',
            reason: 'Checks are still running on payments-api#318.',
          }),
          stepOf({
            index: 1,
            commandId: 'session.archive',
            describe: 'Archive Retry the webhook',
            status: 'skipped',
          }),
        ],
      }),
      entries: EARLIER,
    };
  }
  if (variant === 'history') {
    return { ...IDLE, entries: EARLIER };
  }
  if (variant === 'blocked') {
    return { ...IDLE, voiceMic: 'blocked', entries: EARLIER };
  }
  if (variant === 'downloading') {
    return { ...IDLE, voiceMic: 'downloading' };
  }
  if (variant === 'typed') {
    return {
      ...IDLE,
      voicePlan: planOf({
        id: 'plan-light',
        utterance: LIGHT,
        language: null,
        source: 'typed',
        status: 'done',
        steps: [
          stepOf({
            index: 0,
            commandId: 'theme.set',
            describe: 'Switch to light theme',
            status: 'done',
          }),
        ],
      }),
      entries: EARLIER,
    };
  }
  return IDLE;
};

type PlanTurnParams = {
  readonly plan: Plan;
};

const planTurnOf = ({ plan }: PlanTurnParams): VoiceTurnEntry => {
  const entry = historyEntryOf({
    plan,
    createdAt: new Date().toISOString(),
    meta: { threadId: null, workspaceId: null, place: { label: '', refs: [] }, origin: 'user' },
  });
  return {
    ...entry,
    items: plan.steps.map((step) => ({ kind: 'action', stepIndex: step.index })),
  };
};

export const installVoiceScene = ({ variant }: VariantParams): void => {
  const { entries, ...seed } = seedOf({ variant });
  const plan = seed.voicePlan;
  const withPlan =
    plan === null || entries.some((entry) => entry.id === plan.id)
      ? entries
      : [planTurnOf({ plan }), ...entries];
  useAppStore.setState({
    ...seed,
    ...turnsStateOf({
      entries: withPlan.map((entry) => ({ ...entry, workspaceId: WORKSPACE_ID })),
    }),
    ...(variant === 'topics' ? topicsSeedOf() : {}),
    voiceLanguage: {
      choice: 'auto',
      detected: variant === 'idle' ? null : 'it',
      settled: variant === 'idle' ? null : 'it',
      spoken: variant === 'idle' ? [] : ['it'],
    },
  });
};
