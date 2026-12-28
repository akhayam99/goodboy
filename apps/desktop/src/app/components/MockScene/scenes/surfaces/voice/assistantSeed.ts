import type { VoiceThreadRecord, VoiceTurnItem } from '@goodboy/types';
import type {
  CoveredStep,
  Plan,
  PlanStep,
  StepStatus,
} from '../../../../../../features/commands/plan';
import { LISTEN_NOTES } from '../../../../../../features/voice/listening/listenNotes';
import { historyOutcomeOf } from '../../../../../../features/voice/historyOutcomeOf';
import { voiceWorkspaceOf } from '../../../../../../features/voice/voiceWorkspaceOf';
import { turnEntryOf } from '../../../../../../features/voice/turnEntryOf';
import { turnsStateOf } from '../../../../../../features/voice/turnsStateOf';
import { useAppStore } from '../../../../../../store';
import { REPLACED_BY_NEWER } from '../../../../../../store/slices/voice/replacedByNewer';
import type {
  VoiceListenNote,
  VoiceListening,
  VoiceSpoken,
  VoiceTurnEntry,
} from '../../../../../../store/slices/voice/state';
import { waitingAnswerOf } from './waitingAnswerOf';

export type AssistantVariant =
  | 'empty'
  | 'thinking'
  | 'working'
  | 'action'
  | 'confirm'
  | 'confirm-typed'
  | 'confirm-group'
  | 'confirm-refused'
  | 'steps'
  | 'steps-running'
  | 'steps-done'
  | 'choice'
  | 'failed'
  | 'answer'
  | 'mail'
  | 'wide'
  | 'failover'
  | 'interrupted'
  | 'conversation'
  | 'listening'
  | 'listening-paused'
  | 'listening-stopped';

type VariantParams = {
  readonly variant: AssistantVariant;
};

type SceneStep = {
  readonly commandId: string;
  readonly text: string;
  readonly status: StepStatus;
  readonly reason: string | null;
  readonly pendingText: string | null;
  readonly verb: string;
  readonly undoId?: string;
  readonly covers?: ReadonlyArray<CoveredStep>;
};

type TurnParams = {
  readonly id: string;
  readonly said: string;
  readonly languages: ReadonlyArray<string>;
  readonly status: 'running' | 'done' | 'failed' | 'cancelled';
  readonly steps: ReadonlyArray<SceneStep>;
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly minutesAgo: number;
  readonly source?: 'voice' | 'typed';
};

const NOW = Date.now();

type AtParams = { readonly minutesAgo: number };

type StepParams = { readonly step: SceneStep; readonly index: number };

type SceneTurnParams = { readonly turn: TurnParams };

const atOf = ({ minutesAgo }: AtParams): string =>
  new Date(NOW - minutesAgo * 60_000).toISOString();

const stepOf = ({ step, index }: StepParams): PlanStep => ({
  index,
  commandId: step.commandId,
  raw: {},
  status: step.status,
  describe: step.text,
  resolved: null,
  picked: {},
  pending:
    step.pendingText === null
      ? null
      : {
          kind: 'confirm',
          text: step.pendingText,
          verb: step.verb,
          ...(step.covers === undefined ? {} : { covers: step.covers }),
        },
  isConfirmed: step.status !== 'needs',
  outcome: null,
  reason: step.reason,
  undoId: step.undoId ?? null,
  inverse: null,
  seen: null,
});

const planOf = ({ turn }: SceneTurnParams): Plan => ({
  id: turn.id,
  utterance: turn.said,
  language: turn.languages[0] ?? null,
  source: turn.source ?? 'voice',
  status: turn.steps.some((step) => step.status === 'needs')
    ? 'needs'
    : turn.steps.some((step) => step.status === 'running')
      ? 'running'
      : turn.status === 'failed'
        ? 'failed'
        : 'done',
  screen: { sessionId: null },
  steps: turn.steps.map((step, index) => stepOf({ step, index })),
});

const entryOf = ({ turn }: SceneTurnParams): VoiceTurnEntry => {
  const steps = turn.steps.map((step, index) => ({
    index,
    commandId: step.commandId,
    text: step.text,
    status: step.status,
    reason: step.reason,
    touched: [],
    inverse: null,
    undoId: step.undoId ?? null,
  }));
  return turnEntryOf({
    id: turn.id,
    said: turn.said,
    languages: turn.languages,
    source: turn.source ?? 'voice',
    outcome: historyOutcomeOf({ status: turn.status, steps }),
    status: turn.status,
    steps,
    items: turn.items,
    createdAt: atOf({ minutesAgo: turn.minutesAgo }),
    workspaceId: voiceWorkspaceOf({ state: useAppStore.getState() }),
  });
};

const READS: ReadonlyArray<VoiceTurnItem> = [
  {
    kind: 'read',
    tool: 'look.pullRequest',
    label: 'Checks of #318',
    concluded: 'Checks of #318: 6 passed, none running',
    isUntrusted: false,
  },
  {
    kind: 'read',
    tool: 'look.lead',
    label: 'The Lead of payments-api',
    concluded: 'payments-api: the Lead is idle',
    isUntrusted: false,
  },
];

const THINKING: TurnParams = {
  id: 'scene-thinking',
  said: 'se i test passano, mergia la 318 e dillo al Lead',
  languages: ['it'],
  status: 'running',
  minutesAgo: 0,
  steps: [],
  items: [],
};

const WORKING: TurnParams = {
  id: 'scene-working',
  said: 'se i test passano, mergia la 318 e dillo al Lead',
  languages: ['it'],
  status: 'running',
  minutesAgo: 1,
  steps: [],
  items: READS,
};

const ACTION: TurnParams = {
  id: 'scene-action',
  said: 'filtra la board per payments-api',
  languages: ['it'],
  status: 'done',
  minutesAgo: 1,
  steps: [
    {
      commandId: 'board.filter',
      text: 'Filter board by payments-api',
      status: 'done',
      reason: null,
      pendingText: null,
      verb: 'Filter',
      undoId: 'scene-undo',
    },
  ],
  items: [
    { kind: 'action', stepIndex: 0 },
    { kind: 'end', text: 'Done.' },
  ],
};

type ActParams = {
  readonly commandId: string;
  readonly text: string;
  readonly status: StepStatus;
  readonly verb: string;
  readonly undoId?: string;
};

const actOf = ({ commandId, text, status, verb, undoId }: ActParams): SceneStep => ({
  commandId,
  text,
  status,
  reason: null,
  pendingText: status === 'needs' ? text : null,
  verb,
  ...(undoId === undefined ? {} : { undoId }),
});

const MERGE = {
  commandId: 'pullRequest.merge',
  text: 'Merge payments-api#318 Retry failed charges',
  verb: 'Merge',
} as const;

const MERGE_NEXT = {
  commandId: 'pullRequest.merge',
  text: 'Merge ledger-core#57 Round the totals',
  verb: 'Merge',
} as const;

const FILTER = {
  commandId: 'board.filter',
  text: 'Filter board by payments-api',
  verb: 'Filter',
  undoId: 'scene-undo-filter',
} as const;

const ARCHIVE = {
  commandId: 'session.archive',
  text: 'Archive Retry failed charges',
  verb: 'Archive',
  undoId: 'scene-undo-archive',
} as const;

const CONFIRM: TurnParams = {
  id: 'scene-confirm',
  said: 'mergia la 318 di payments-api',
  languages: ['it'],
  status: 'running',
  minutesAgo: 1,
  steps: [actOf({ ...MERGE, status: 'needs' })],
  items: [...READS, { kind: 'action', stepIndex: 0 }],
};

const CONFIRM_TYPED: TurnParams = {
  ...CONFIRM,
  said: 'merge 318 of payments-api',
  languages: [],
  source: 'typed',
};

const CONFIRM_GROUP: TurnParams = {
  ...CONFIRM,
  said: 'mergia la 318 e la 57, poi archivia la sessione',
  steps: [
    {
      ...actOf({ ...MERGE, status: 'needs' }),
      covers: [{ index: 1, text: MERGE_NEXT.text, args: {}, seen: null }],
    },
    actOf({ ...MERGE_NEXT, status: 'waiting' }),
    actOf({ ...ARCHIVE, status: 'waiting' }),
  ],
  items: [
    { kind: 'action', stepIndex: 0 },
    { kind: 'action', stepIndex: 1 },
    { kind: 'action', stepIndex: 2 },
  ],
};

const STEPS: TurnParams = {
  ...CONFIRM_GROUP,
  id: 'scene-steps',
  said: 'filter the board by payments-api, merge 318 and archive the session',
  languages: ['en'],
  steps: [
    actOf({ ...FILTER, status: 'done' }),
    actOf({ ...MERGE, status: 'needs' }),
    actOf({ ...ARCHIVE, status: 'waiting' }),
  ],
};

const STEPS_RUNNING: TurnParams = {
  ...STEPS,
  steps: [
    actOf({ ...FILTER, status: 'done' }),
    actOf({ ...MERGE, status: 'running' }),
    actOf({ ...ARCHIVE, status: 'waiting' }),
  ],
};

const STEPS_DONE: TurnParams = {
  ...STEPS,
  said: 'filter the board by payments-api and archive the session',
  status: 'done',
  steps: [actOf({ ...FILTER, status: 'done' }), actOf({ ...ARCHIVE, status: 'done' })],
  items: [
    { kind: 'action', stepIndex: 0 },
    { kind: 'action', stepIndex: 1 },
  ],
};

const CONVERSATION: ReadonlyArray<TurnParams> = [
  {
    id: 'scene-talk-4',
    said: 'premi Y',
    languages: ['it'],
    status: 'done',
    minutesAgo: 1,
    steps: [
      {
        commandId: 'terminal.press',
        text: 'Press Y in the terminal tab northwind',
        status: 'done',
        reason: null,
        pendingText: null,
        verb: 'Press',
      },
    ],
    items: [{ kind: 'action', stepIndex: 0 }],
  },
  {
    id: 'scene-talk-3',
    said: 'cosa chiede il terminale?',
    languages: ['it'],
    status: 'done',
    minutesAgo: 2,
    steps: [],
    items: [
      { kind: 'heard', raw: 'cosa kiede il terminal e' },
      {
        kind: 'read',
        tool: 'look.terminal',
        label: 'Terminal',
        concluded: 'northwind waits for an answer',
        isUntrusted: true,
      },
      {
        kind: 'answer',
        markdown: 'Chiede se installare la versione nuova. Aspetta **Y** oppure **N**.',
        refs: [],
        asOf: null,
      },
    ],
  },
  {
    id: 'scene-talk-2',
    said: 'una scheda di terminale',
    languages: ['it'],
    status: 'done',
    minutesAgo: 3,
    steps: [
      {
        commandId: 'terminal.newTab',
        text: 'Open a terminal tab in northwind',
        status: 'done',
        reason: null,
        pendingText: null,
        verb: 'Open',
      },
    ],
    items: [{ kind: 'action', stepIndex: 0 }],
  },
  {
    id: 'scene-talk-1',
    said: 'aprine una',
    languages: ['it'],
    status: 'done',
    minutesAgo: 4,
    steps: [],
    items: [
      {
        kind: 'choice',
        question: 'Cosa apro?',
        options: ['Una scheda di terminale', 'Una sessione nuova'],
        picked: 0,
      },
    ],
  },
];

const FAILED: TurnParams = {
  id: 'scene-failed',
  said: 'lancia i test di ledger-core e poi mergia la 57',
  languages: ['it'],
  status: 'failed',
  minutesAgo: 2,
  steps: [
    {
      commandId: 'terminal.run',
      text: 'Run the tests in ledger-core',
      status: 'failed',
      reason: '2 tests failed in ledger.spec',
      pendingText: null,
      verb: 'Run',
    },
    {
      commandId: 'pullRequest.merge',
      text: 'Merge pull request #57',
      status: 'skipped',
      reason: 'Skipped: step 1 failed',
      pendingText: null,
      verb: 'Merge',
    },
  ],
  items: [
    { kind: 'action', stepIndex: 0 },
    { kind: 'action', stepIndex: 1 },
    {
      kind: 'choice',
      question: 'The tests failed, so I did not merge. What now?',
      options: ['Tell the Lead to fix the 2 failing tests', 'Open the test output in Terminal'],
      picked: null,
    },
  ],
};

const CHOICE: TurnParams = {
  id: 'scene-choice',
  said: 'apri la sessione dei retry',
  languages: ['it'],
  status: 'done',
  minutesAgo: 1,
  steps: [],
  items: [
    {
      kind: 'read',
      tool: 'look.sessions',
      label: 'Sessions about retries',
      concluded: 'Two sessions match "retry"',
      isUntrusted: false,
    },
    {
      kind: 'choice',
      question: 'Two sessions match "retry". Which one?',
      options: [
        'Fix retry backoff, payments-api, 2h ago',
        'Retry queue cleanup, notify-relay, 3d ago',
      ],
      picked: null,
    },
  ],
};

const ANSWER: TurnParams = {
  id: 'scene-answer',
  said: 'what needs me',
  languages: ['en'],
  status: 'done',
  minutesAgo: 2,
  steps: [],
  items: [
    ...READS,
    {
      kind: 'answer',
      markdown: waitingAnswerOf({ count: 0 }),
      refs: [],
      asOf: null,
    },
  ],
};

const MAIL_ANSWER: TurnParams = {
  id: 'scene-mail-answer',
  said: 'cosa vuole Nora?',
  languages: ['it'],
  status: 'done',
  minutesAgo: 2,
  steps: [],
  items: [
    {
      kind: 'read',
      tool: 'look.mails',
      label: 'Mail',
      concluded: '3 mails',
      isUntrusted: true,
    },
    {
      kind: 'read',
      tool: 'look.mail',
      label: 'Mail',
      concluded: 'One mail',
      isUntrusted: true,
    },
    {
      kind: 'answer',
      markdown:
        'Nora chiede se la correzione degli arrotondamenti esce entro venerdì, perché due fatture di Northwind sono sbagliate di un centesimo.',
      refs: [],
      asOf: null,
    },
  ],
};

const MAIL_REPLY: TurnParams = {
  id: 'scene-mail-reply',
  said: 'rispondi che va bene venerdì',
  languages: ['it'],
  status: 'done',
  minutesAgo: 1,
  steps: [
    {
      commandId: 'mail.draftReply',
      text: 'Open a draft reply to Nora Vale',
      status: 'done',
      reason: null,
      pendingText: null,
      verb: 'Open',
    },
  ],
  items: [
    { kind: 'action', stepIndex: 0 },
    { kind: 'end', text: 'Done.' },
  ],
};

const INTERRUPTED: TurnParams = {
  id: 'scene-interrupted',
  said: 'mergia la 318 di payments-api',
  languages: ['it'],
  status: 'cancelled',
  minutesAgo: 3,
  steps: [],
  items: [...READS, { kind: 'end', text: REPLACED_BY_NEWER }],
};

const BEFORE: Readonly<Partial<Record<AssistantVariant, ReadonlyArray<TurnParams>>>> = {
  interrupted: [INTERRUPTED],
  mail: [MAIL_ANSWER],
  conversation: CONVERSATION.slice(1),
};

const OPEN_FIRST: Readonly<Record<AssistantVariant, TurnParams | null>> = {
  empty: null,
  thinking: THINKING,
  working: WORKING,
  action: ACTION,
  confirm: CONFIRM,
  'confirm-typed': CONFIRM_TYPED,
  'confirm-group': CONFIRM_GROUP,
  'confirm-refused': CONFIRM,
  steps: STEPS,
  'steps-running': STEPS_RUNNING,
  'steps-done': STEPS_DONE,
  choice: CHOICE,
  mail: MAIL_REPLY,
  failed: FAILED,
  answer: ANSWER,
  wide: ANSWER,
  failover: ANSWER,
  interrupted: ANSWER,
  conversation: CONVERSATION[0] ?? null,
  listening: ACTION,
  'listening-paused': ACTION,
  'listening-stopped': ACTION,
};

const LISTEN_ID = 'scene-listen';

const LISTENING: VoiceListening = {
  token: LISTEN_ID,
  windowLabel: 'main',
  listenId: LISTEN_ID,
  state: 'listening',
  isAway: false,
  closedPhraseIds: [],
};

const LISTENS: Readonly<Partial<Record<AssistantVariant, VoiceListening>>> = {
  listening: LISTENING,
  'confirm-refused': LISTENING,
  'listening-paused': { ...LISTENING, state: 'paused', isAway: true },
};

const NOTES: Readonly<Partial<Record<AssistantVariant, VoiceListenNote>>> = {
  'listening-stopped': { text: LISTEN_NOTES.quiet, isFault: false },
};

const arrivingOf = (): VoiceSpoken => ({
  id: `${LISTEN_ID}:1`,
  said: 'which sessions wait',
  pendingWords: 'for me',
  language: 'en',
  workspaceId: voiceWorkspaceOf({ state: useAppStore.getState() }),
  isFinal: false,
  startedAtMs: 0,
  workingHeardId: null,
});

const threadOf = (): VoiceThreadRecord | null => {
  const workspaceId = voiceWorkspaceOf({ state: useAppStore.getState() });
  return workspaceId === null
    ? null
    : {
        id: 'scene-thread',
        workspaceId,
        startedAt: atOf({ minutesAgo: 4 }),
        lastAt: atOf({ minutesAgo: 1 }),
        summary: '',
        focus: [],
        turns: CONVERSATION.map((turn) => ({
          id: turn.id,
          said: turn.said,
          headline: turn.said,
          outcome: 'Done',
          at: atOf({ minutesAgo: turn.minutesAgo }),
        })).reverse(),
      };
};

const REFUSED = {
  planId: CONFIRM.id,
  stepIndex: 0,
  askedAt: NOW,
  refusedWord: 'sì',
  isCutOff: false,
} as const;

export const installAssistantScene = ({ variant }: VariantParams): void => {
  const turn = OPEN_FIRST[variant];
  useAppStore.setState({
    voiceMic: 'ready',
    voiceHeard: null,
    voiceThread: variant === 'conversation' ? threadOf() : null,
    voiceListening: LISTENS[variant] ?? null,
    voiceListenNote: NOTES[variant] ?? null,
    voiceSpoken: variant === 'listening' ? [arrivingOf()] : [],
    voiceConfirmWait: variant === 'confirm-refused' ? { ...REFUSED, askedAt: Date.now() } : null,
    voiceLevel: variant === 'listening' ? 0.3 : 0,
    voicePlan: turn !== null && turn.steps.length > 0 ? planOf({ turn }) : null,
    voiceAnsweredBy:
      variant === 'failover' ? { providerId: 'codex', model: 'gpt-5.6-luna', effort: 'low' } : null,
    ...turnsStateOf({
      entries: [turn, ...(BEFORE[variant] ?? [])].flatMap((entry) =>
        entry === null ? [] : [entryOf({ turn: entry })],
      ),
    }),
  });
  useAppStore.getState().openDrawer({ kind: 'assistant', sessionId: null, payload: null });
  if (variant === 'wide') {
    useAppStore.getState().maximizeDock({ kind: 'assistant' });
  }
};
