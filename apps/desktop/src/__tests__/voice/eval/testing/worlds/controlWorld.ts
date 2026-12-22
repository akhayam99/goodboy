import type { Plan, PlanStep } from '../../../../../features/commands/plan';
import { registerShownMoves } from '../../../../../features/suggestions/shownMoves/registerShownMoves';
import type { ShownMove } from '../../../../../features/suggestions/shownMoves/shownMove';
import type { VoiceTurnEntry } from '../../../../../store/slices/voice/state';
import type { WorldBuilder, WorldParams } from './caseWorld';
import { worldOf } from './worldOf';

type FxParams = Pick<WorldParams, 'fx'>;

const stepOf = ({ fx }: FxParams): PlanStep => ({
  index: 0,
  commandId: 'agent.stop',
  raw: { agent: fx.a2.id },
  status: 'done',
  describe: 'Stop the reviewer',
  resolved: { agent: fx.a2.id },
  picked: {},
  pending: null,
  isConfirmed: false,
  outcome: null,
  reason: null,
  undoId: null,
  inverse: null,
  seen: null,
});

const failedPlanOf = ({ fx }: FxParams): Plan => ({
  id: 'plan-failed',
  utterance: 'stop the reviewer',
  language: 'en',
  source: 'typed',
  status: 'failed',
  screen: { sessionId: fx.s2.id },
  steps: [{ ...stepOf({ fx }), status: 'failed', reason: 'The agent did not stop.' }],
});

const askingPlanOf = ({ fx }: FxParams): Plan => ({
  id: 'plan-asking',
  utterance: 'archive the webhook retry session',
  language: 'en',
  source: 'typed',
  status: 'needs',
  screen: { sessionId: fx.s2.id },
  steps: [
    {
      ...stepOf({ fx }),
      commandId: 'session.archive',
      raw: { session: fx.s2.id },
      resolved: { session: fx.s2.id },
      status: 'needs',
      describe: 'Archive Retry webhooks without double credit',
      pending: {
        kind: 'confirm',
        text: 'Archive Retry webhooks without double credit',
        verb: 'Archive',
      },
    },
  ],
});

const doneTurnOf = ({ fx }: FxParams): VoiceTurnEntry => ({
  id: 'turn-stop',
  threadId: null,
  workspaceId: fx.workspace.id,
  origin: 'user',
  source: 'typed',
  said: 'stop the reviewer',
  languages: ['en'],
  place: { label: 'Board', refs: [] },
  status: 'done',
  outcome: 'Stopped the reviewer',
  isTainted: false,
  steps: [
    {
      index: 0,
      commandId: 'agent.stop',
      text: 'Stop the reviewer',
      status: 'done',
      reason: null,
      touched: [{ kind: 'agent', id: fx.a2.id }],
      inverse: { commandId: 'agent.resume', args: { agent: fx.a2.id } },
      undoId: null,
    },
  ],
  items: [],
  createdAt: '2026-12-15T10:05:00.000Z',
});

const MOVES: ReadonlyArray<ShownMove> = [
  { id: 'fix-checks', title: 'Fix the failing checks' },
  { id: 'rerun-check', title: 'Rerun the flaky check' },
].map((move) => ({
  ...move,
  run: () => undefined,
  blockedReason: null,
  notNow: () => undefined,
  discuss: () => undefined,
}));

export const controlWorld: WorldBuilder = ({ fx, commandId }) => {
  if (commandId.startsWith('suggestion.')) {
    return worldOf({
      state: {},
      warm: async () => {
        registerShownMoves({ sessionId: fx.s2.id, read: () => MOVES });
      },
    });
  }
  switch (commandId) {
    case 'voice.retry':
      return worldOf({ state: { voicePlan: failedPlanOf({ fx }) } });
    case 'voice.confirm':
      return worldOf({ state: { voicePlan: askingPlanOf({ fx }) } });
    case 'voice.undoLast': {
      const turn = doneTurnOf({ fx });
      return worldOf({ state: { voiceTurns: { [turn.id]: turn }, voiceTurnIds: [turn.id] } });
    }
    default:
      return null;
  }
};
