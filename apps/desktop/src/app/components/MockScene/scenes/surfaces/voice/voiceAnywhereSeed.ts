import type { Plan, PlanStep, StepStatus } from '../../../../../../features/commands/plan';
import { turnEntryOf } from '../../../../../../features/voice/turnEntryOf';
import { turnsStateOf } from '../../../../../../features/voice/turnsStateOf';
import { useAppStore } from '../../../../../../store';
import type { VoiceHeard, VoiceTurnEntry } from '../../../../../../store/slices/voice/state';
import { historyOutcomeOf } from '../../../../../../features/voice/historyOutcomeOf';

export type VoiceAnywhereVariant = 'listening' | 'confirm' | 'result' | 'failed' | 'choice';

type VariantParams = {
  readonly variant: VoiceAnywhereVariant;
};

type StepParams = {
  readonly status: StepStatus;
};

type HeardParams = {
  readonly verdict: VoiceHeard['verdict'];
  readonly said: string;
  readonly pendingWords: number;
};

const FLOAT_ID = 'float-scene';
const PLAN_ID = 'plan-anywhere';
const SAID = 'allow Lead to run the tests';
const STEP_TEXT = 'Allow Lead to run pnpm test in ledger-core';
const DONE_SAID = 'switch to the dark theme';
const DONE_TEXT = 'Switch to the dark theme';
const DONE_INVERSE = { commandId: 'theme.set', args: { theme: 'light' } };

type Shape = {
  readonly said: string;
  readonly commandId: string;
  readonly text: string;
  readonly inverse: typeof DONE_INVERSE | null;
};

const shapeOf = ({ status }: StepParams): Shape =>
  status === 'done'
    ? { said: DONE_SAID, commandId: 'theme.set', text: DONE_TEXT, inverse: DONE_INVERSE }
    : { said: SAID, commandId: 'lead.allow', text: STEP_TEXT, inverse: null };
const REFUSED = 'Lead stopped waiting for this permission.';
const CHOICE_SAID = 'open the retry session';
const CHOICE_QUESTION = 'Two sessions match retry. Which one?';
const CHOICE_OPTIONS = ['Fix retry backoff in payments-api', 'Retry queue cleanup in notify-relay'];

const heardOf = ({ verdict, said, pendingWords }: HeardParams): VoiceHeard => ({
  id: 'heard-anywhere',
  captureId: 'capture-anywhere',
  said,
  pendingWords,
  source: 'voice',
  language: 'en',
  verdict,
  error: null,
});

const stepOf = ({ status }: StepParams): PlanStep => ({
  index: 0,
  commandId: shapeOf({ status }).commandId,
  raw: {},
  status,
  describe: shapeOf({ status }).text,
  resolved: null,
  picked: {},
  pending:
    status === 'needs'
      ? {
          kind: 'confirm',
          text: 'Allow Lead to run pnpm test in ledger-core. This time only; Lead asks again for any other command.',
          verb: 'Allow',
        }
      : null,
  isConfirmed: status !== 'needs',
  outcome: null,
  reason: status === 'failed' ? REFUSED : null,
  undoId: null,
  inverse: shapeOf({ status }).inverse,
  seen: null,
});

const planOf = ({ status }: StepParams): Plan => ({
  id: PLAN_ID,
  utterance: shapeOf({ status }).said,
  language: 'en',
  source: 'voice',
  status: status === 'needs' ? 'needs' : status === 'failed' ? 'failed' : 'done',
  screen: { sessionId: null },
  steps: [stepOf({ status })],
});

const entryOf = ({ status }: StepParams): VoiceTurnEntry => {
  const shape = shapeOf({ status });
  const steps = [
    {
      index: 0,
      commandId: shape.commandId,
      text: shape.text,
      status,
      reason: status === 'failed' ? REFUSED : null,
      touched: status === 'done' ? [{ kind: 'setting', id: 'theme' }] : [],
      inverse: shape.inverse,
      undoId: null,
    },
  ];
  const entryStatus = status === 'failed' ? 'failed' : 'done';
  return turnEntryOf({
    id: PLAN_ID,
    said: shape.said,
    languages: ['en'],
    source: 'voice',
    outcome: historyOutcomeOf({ status: entryStatus, steps }),
    status: entryStatus,
    steps,
    createdAt: new Date().toISOString(),
  });
};

const choiceEntryOf = (): VoiceTurnEntry =>
  turnEntryOf({
    id: PLAN_ID,
    said: CHOICE_SAID,
    languages: ['en'],
    source: 'voice',
    outcome: 'Waiting for your pick',
    status: 'running',
    steps: [],
    createdAt: new Date().toISOString(),
    items: [{ kind: 'choice', question: CHOICE_QUESTION, options: CHOICE_OPTIONS, picked: null }],
  });

export const installVoiceAnywhere = ({ variant }: VariantParams): void => {
  if (variant === 'choice') {
    useAppStore.setState({
      voicePeekId: PLAN_ID,
      voiceMic: 'ready',
      voiceHeard: {
        ...heardOf({ verdict: 'planned', said: CHOICE_SAID, pendingWords: 0 }),
        id: PLAN_ID,
      },
      voicePlan: null,
      ...turnsStateOf({ entries: [choiceEntryOf()] }),
    });
    return;
  }
  if (variant === 'listening') {
    useAppStore.setState({
      voicePeekId: FLOAT_ID,
      voiceMic: 'listening',
      voiceLevel: 0.6,
      voiceHeard: heardOf({
        verdict: 'listening',
        said: 'allow Lead to run',
        pendingWords: 2,
      }),
      voicePlan: null,
    });
    return;
  }
  const status: StepStatus =
    variant === 'confirm' ? 'needs' : variant === 'failed' ? 'failed' : 'done';
  useAppStore.setState({
    voicePeekId: FLOAT_ID,
    voiceMic: 'ready',
    voiceHeard: heardOf({ verdict: 'planned', said: shapeOf({ status }).said, pendingWords: 0 }),
    voicePlan: planOf({ status }),
    ...turnsStateOf({ entries: variant === 'confirm' ? [] : [entryOf({ status })] }),
  });
};
