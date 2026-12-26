import type { AutoPhase } from '@goodboy/db';
import { MOCK_LONG_COMMAND } from '../../mockCommands';
import type { AgentRowSpec, LeadSpeech } from './agentRowsSeed';

export type AgentRowsStage = 'states' | 'work' | 'story' | 'pushes' | 'asks' | 'command';

type StageData = Readonly<{
  phase: AutoPhase;
  specs: ReadonlyArray<AgentRowSpec>;
  speech: ReadonlyArray<LeadSpeech>;
}>;

const ASK = 'A retried webhook posts a second credit. Find why, fix it and open a pull request.';

const MOVED = 'moved Implementer from Cursor to Claude: out of quota';

type EditParams = {
  readonly path: string;
};

const edit = ({ path }: EditParams) => ({
  name: 'Edit',
  input: { file_path: path },
});

const STATES: StageData = {
  phase: 'waiting',
  speech: [{ from: 'you', text: ASK, atMin: 40 }],
  specs: [
    {
      key: 'write',
      role: 'implementer',
      task: 'Store the event id with each credit',
      provider: 'codex',
      model: 'gpt-5.5',
      startedMin: 3,
      tool: edit({ path: 'src/creditWriter.ts' }),
    },
    {
      key: 'moved',
      role: 'implementer',
      task: 'Show a retried delivery as one row',
      startedMin: 2,
      tool: { name: 'Bash', input: { command: 'pnpm test' } },
      failovers: [MOVED],
      helpers: 2,
    },
    {
      key: 'failed',
      role: 'tester',
      task: 'Replay last week of refunds',
      state: 'settled',
      outcome: 'failed',
      said: 'Two tests still fail',
      startedMin: 9,
      ranMin: 4,
    },
    {
      key: 'read',
      role: 'reviewer',
      task: 'Read the change in ledger-core',
      provider: 'codex',
      model: 'gpt-5.5',
      state: 'settled',
      said: 'No problem found.',
      startedMin: 8,
      ranMin: 3,
    },
    {
      key: 'stopped',
      role: 'scout',
      task: 'Find who else reads the delivery id',
      state: 'settled',
      outcome: 'stopped',
      stoppedBy: 'you',
      startedMin: 7,
      ranMin: 0.7,
    },
    {
      key: 'push',
      role: 'git',
      task: 'Push hl/credit-once',
      state: 'accepted',
      startedMin: 1,
    },
  ],
};

const WORK: StageData = {
  phase: 'waiting',
  speech: [
    { from: 'you', text: ASK, atMin: 13 },
    {
      from: 'lead',
      text: 'I found it. Our guard looks at the delivery id, and the processor sends a new one with every retry.',
      atMin: 11,
    },
  ],
  specs: [
    {
      key: 'write',
      role: 'implementer',
      task: 'Store the event id with each credit',
      provider: 'codex',
      model: 'gpt-5.5',
      startedMin: 3,
      tool: edit({ path: 'src/creditWriter.ts' }),
      request: { step: '1' },
    },
    {
      key: 'list',
      role: 'implementer',
      task: 'Show a retried delivery as one row',
      project: 'notify-relay',
      startedMin: 2.9,
      tool: edit({ path: 'src/deliveryList.tsx' }),
      failovers: [MOVED],
      request: { step: '1b' },
    },
    {
      key: 'test',
      role: 'tester',
      task: 'Test one event three times',
      state: 'accepted',
      startedMin: 2.8,
      request: { step: '2' },
    },
    {
      key: 'read',
      role: 'reviewer',
      task: 'Read the whole change',
      state: 'accepted',
      startedMin: 2.7,
      request: { step: '3' },
    },
  ],
};

const STORY: StageData = {
  phase: 'waiting',
  speech: [
    { from: 'you', text: ASK, atMin: 90 },
    {
      from: 'lead',
      text: 'Fixed. A retry now finds the event id of the first credit and stops there, also when two arrive at the same moment. Six files changed in payments-api and notify-relay, and all tests pass.',
      atMin: 60,
    },
    {
      from: 'you',
      text: 'Now do the same for refunds, and tell support what changed.',
      atMin: 14,
    },
  ],
  specs: [
    {
      key: 'one',
      role: 'implementer',
      task: 'Store the event id with each credit',
      state: 'settled',
      said: 'Each credit keeps its event id, under a unique key.',
      startedMin: 86,
      ranMin: 8,
    },
    {
      key: 'two',
      role: 'implementer',
      task: 'Show a retried delivery as one row',
      project: 'notify-relay',
      state: 'settled',
      said: 'A retried delivery is one row with its tries.',
      startedMin: 85,
      ranMin: 7,
    },
    {
      key: 'three',
      role: 'tester',
      task: 'Test one event three times',
      state: 'settled',
      said: 'Three retries and two at once: one credit each time.',
      startedMin: 75,
      ranMin: 4,
    },
    {
      key: 'four',
      role: 'reviewer',
      task: 'Read the whole change',
      state: 'settled',
      said: 'No problem found.',
      startedMin: 70,
      ranMin: 3,
    },
    {
      key: 'refunds',
      role: 'implementer',
      task: 'Store the event id with each refund',
      provider: 'codex',
      model: 'gpt-5.5',
      state: 'settled',
      said: 'Refunds use the same key as credits.',
      startedMin: 12,
      ranMin: 6,
    },
    {
      key: 'replay',
      role: 'tester',
      task: 'Replay last week of refunds',
      startedMin: 3,
      tool: { name: 'Bash', input: { command: 'pnpm replay --week last' } },
    },
    {
      key: 'note',
      role: 'scribe',
      task: 'Write the note for support',
      startedMin: 0.7,
      tool: edit({ path: 'docs/support-note.md' }),
    },
    {
      key: 'review',
      role: 'reviewer',
      task: 'Read the whole change',
      state: 'accepted',
      startedMin: 0.6,
    },
  ],
};

const PUSH = {
  mode: 'force',
  sha: 'abc1234',
  leaseSha: 'remote111',
  backupRef: 'refs/goodboy/backup/credit-once/keep-1',
  message: null,
  isRetryable: false,
  isConfirmed: false,
  tries: 0,
  reviewerReportId: null,
  differingFiles: 3,
  unseenCommits: null,
};

const PUSHES: StageData = {
  phase: 'answering',
  speech: [{ from: 'you', text: ASK, atMin: 30 }],
  specs: [
    {
      key: 'write',
      role: 'implementer',
      task: 'Store the event id with each credit',
      provider: 'codex',
      model: 'gpt-5.5',
      state: 'settled',
      said: 'Each credit keeps its event id, under a unique key.',
      startedMin: 20,
      ranMin: 8,
      publish: { ...PUSH, state: 'awaiting_confirm', branch: 'hl/retry-window' },
    },
    {
      key: 'list',
      role: 'implementer',
      task: 'Show a retried delivery as one row',
      project: 'notify-relay',
      state: 'settled',
      said: 'A retried delivery is one row with its tries.',
      startedMin: 19,
      ranMin: 7,
      publish: {
        ...PUSH,
        state: 'pushed',
        branch: 'hl/delivery-rows',
        isConfirmed: true,
        tries: 1,
      },
    },
  ],
};

const ASKS: StageData = {
  ...WORK,
  specs: WORK.specs.map((spec) => {
    if (spec.key === 'write') {
      return { ...spec, command: 'pnpm db:migrate --env test' };
    }
    return spec.key === 'list'
      ? {
          ...spec,
          question: {
            text: 'When does a delivery count as stuck?',
            answers: ['After three failed tries', 'After one hour'],
          },
        }
      : spec;
  }),
};

const COMMAND: StageData = {
  phase: 'waiting',
  speech: [
    { from: 'you', text: 'Replay the credits of November before the Monday close.', atMin: 12 },
  ],
  specs: [
    {
      key: 'write',
      role: 'tester',
      task: 'Replay November and compare the totals',
      startedMin: 6,
      command: MOCK_LONG_COMMAND,
    },
  ],
};

export const AGENT_ROWS_STAGES = {
  states: STATES,
  work: WORK,
  story: STORY,
  pushes: PUSHES,
  asks: ASKS,
  command: COMMAND,
} as const satisfies Readonly<Record<AgentRowsStage, StageData>>;
