import type { SessionId } from '@goodboy/types';
import type { Answer } from '../../../../../../features/commands/answer';
import type { Plan } from '../../../../../../features/commands/plan';
import { turnEntryOf } from '../../../../../../features/voice/turnEntryOf';
import { turnsStateOf } from '../../../../../../features/voice/turnsStateOf';
import { useAppStore } from '../../../../../../store';
import { trackerShapeOf } from './trackerShapeOf';
import type { VoiceAnswerShape as Shape } from './voiceAnswerShape';
import type { VoiceTurnEntry } from '../../../../../../store/slices/voice/state';

export type VoiceAnswerVariant = 'status' | 'list' | 'checks' | 'stale' | 'tracker';

type VariantParams = {
  readonly variant: VoiceAnswerVariant;
};

type ShapeParams = {
  readonly shape: Shape;
};

const FLOAT_ID = 'float-answer';
const PLAN_ID = 'plan-answer';
const MINUTE = 60_000;

const firstSessionId = (): SessionId | null => useAppStore.getState().sessions[0]?.id ?? null;

const shapeOf = ({ variant }: VariantParams): Shape => {
  const now = Date.now();
  if (variant === 'tracker') {
    return trackerShapeOf({ now });
  }
  const sessionId = firstSessionId();
  const target =
    sessionId === null ? null : ({ kind: 'session', sessionId } satisfies Answer['target']);
  const prTarget =
    sessionId === null ? null : ({ kind: 'pullRequest', sessionId } satisfies Answer['target']);
  if (variant === 'list') {
    return {
      said: 'quali sono i miei task aperti',
      commandId: 'ask.myTasks',
      describe: 'Your open tasks',
      answer: {
        headline: '4 open sessions on the board',
        facts: [
          { label: 'Needs you', value: '1' },
          { label: 'Running', value: '2' },
          { label: 'In review', value: '1' },
        ],
        target: { kind: 'place', place: 'board' },
        items: [
          'Retry webhooks without double credit',
          'Fix the rounding drift in the settlement export',
          'Check webhook signatures',
          'Draft the payout runbook',
        ].map((label, index) => ({
          key: `item-${index}`,
          label,
          detail: `${(index + 1) * 12}m ago`,
          target: { kind: 'place', place: 'board' },
        })),
        asOf: now,
        refresh: null,
      },
    };
  }
  if (variant === 'status') {
    return {
      said: 'a che punto è la card nuova degli appuntamenti',
      commandId: 'ask.status',
      describe: 'Status of New appointments card',
      answer: {
        headline: 'New appointments card is in review; 1 check is still running',
        facts: [
          { label: 'Agents', value: 'None running' },
          { label: 'Pull request', value: '#318 · Open, 2 of 3 checks passed, 1 still running' },
          { label: 'Last activity', value: '8m ago' },
        ],
        target,
        items: [],
        asOf: now,
        refresh: null,
      },
    };
  }
  const isStale = variant === 'stale';
  return {
    said: 'la PR aperta è verde?',
    commandId: 'ask.prChecks',
    describe: 'Checks of the open pull requests',
    answer: {
      headline: isStale
        ? 'Not yet: 2 of 3 checks passed on New appointments card, 1 still running'
        : 'No: 1 of 3 checks failing on New appointments card',
      facts: [
        { label: 'Pull request', value: '#318 · Open' },
        ...(isStale ? [] : [{ label: 'Failing', value: 'lint' }]),
        { label: 'Review', value: 'Waiting for review' },
        { label: 'Can merge', value: 'Yes' },
      ],
      target: prTarget,
      items: [],
      asOf: isStale ? now - 12 * MINUTE : now,
      refresh: sessionId === null ? null : { workspaceId: null, sessionIds: [sessionId] },
    },
  };
};

const planOf = ({ shape }: ShapeParams): Plan => ({
  id: PLAN_ID,
  utterance: shape.said,
  language: 'it',
  source: 'voice',
  status: 'done',
  screen: { sessionId: null },
  steps: [
    {
      index: 0,
      commandId: shape.commandId,
      raw: {},
      status: 'done',
      describe: shape.describe,
      resolved: {},
      picked: {},
      pending: null,
      isConfirmed: false,
      outcome: { isOk: true, touched: [], answer: shape.answer },
      reason: null,
      undoId: null,
      inverse: null,
      seen: null,
    },
  ],
});

const entryOf = ({ shape }: ShapeParams): VoiceTurnEntry =>
  turnEntryOf({
    id: PLAN_ID,
    said: shape.said,
    languages: ['it'],
    source: 'voice',
    outcome: shape.answer.headline,
    status: 'done',
    steps: [
      {
        index: 0,
        commandId: shape.commandId,
        text: shape.describe,
        status: 'done',
        reason: null,
        touched: [],
        inverse: null,
        undoId: null,
      },
    ],
    createdAt: new Date().toISOString(),
  });

export const installVoiceAnswer = ({ variant }: VariantParams): void => {
  const shape = shapeOf({ variant });
  useAppStore.setState({
    voiceFloatId: FLOAT_ID,
    voiceMic: 'ready',
    voiceHeard: {
      id: 'heard-answer',
      captureId: 'capture-answer',
      said: shape.said,
      pendingWords: 0,
      source: 'voice',
      language: 'it',
      verdict: 'planned',
      error: null,
    },
    voicePlan: planOf({ shape }),
    ...turnsStateOf({ entries: [entryOf({ shape })] }),
  });
};
