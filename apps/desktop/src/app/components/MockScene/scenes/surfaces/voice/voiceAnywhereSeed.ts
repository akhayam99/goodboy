import type { Plan, PlanStep, StepStatus } from '../../../../../../features/commands/plan';
import { useAppStore } from '../../../../../../store';
import type { VoiceHeard, VoiceHistoryEntry } from '../../../../../../store/slices/voice/state';

export type VoiceAnywhereVariant = 'listening' | 'confirm' | 'result' | 'failed';

type VariantParams = {
  readonly variant: VoiceAnywhereVariant;
};

type StepParams = {
  readonly status: StepStatus;
};

type HeardParams = {
  readonly verdict: VoiceHeard['verdict'];
  readonly said: string;
  readonly partial: string;
};

const FLOAT_ID = 'float-scene';
const PLAN_ID = 'plan-anywhere';
const SAID = 'allow Lead to run the tests';
const STEP_TEXT = 'Allow Lead to run pnpm test in ledger-core';
const REFUSED = 'Lead stopped waiting for this permission.';

const heardOf = ({ verdict, said, partial }: HeardParams): VoiceHeard => ({
  id: 'heard-anywhere',
  captureId: 'capture-anywhere',
  said,
  partial,
  source: 'voice',
  language: 'en',
  verdict,
  error: null,
});

const stepOf = ({ status }: StepParams): PlanStep => ({
  index: 0,
  commandId: 'lead.allow',
  raw: {},
  status,
  describe: STEP_TEXT,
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
  inverse: null,
  seen: null,
});

const planOf = ({ status }: StepParams): Plan => ({
  id: PLAN_ID,
  utterance: SAID,
  language: 'en',
  source: 'voice',
  status: status === 'needs' ? 'needs' : status === 'failed' ? 'failed' : 'done',
  screen: { sessionId: null },
  steps: [stepOf({ status })],
});

const entryOf = ({ status }: StepParams): VoiceHistoryEntry => ({
  id: PLAN_ID,
  said: SAID,
  language: 'en',
  source: 'voice',
  outcome: status === 'failed' ? `Stopped at step 1: ${REFUSED}` : '1 step done',
  status: status === 'failed' ? 'failed' : 'done',
  steps: [
    {
      index: 0,
      commandId: 'lead.allow',
      text: STEP_TEXT,
      status,
      reason: status === 'failed' ? REFUSED : null,
      touched: [],
      inverse: null,
      undoId: null,
    },
  ],
  createdAt: new Date().toISOString(),
});

export const installVoiceAnywhere = ({ variant }: VariantParams): void => {
  if (variant === 'listening') {
    useAppStore.setState({
      voiceFloatId: FLOAT_ID,
      voiceMic: 'listening',
      voiceHeard: heardOf({
        verdict: 'listening',
        said: 'allow Lead to run ',
        partial: 'the tests',
      }),
      voicePlan: null,
    });
    return;
  }
  const status: StepStatus =
    variant === 'confirm' ? 'needs' : variant === 'failed' ? 'failed' : 'done';
  useAppStore.setState({
    voiceFloatId: FLOAT_ID,
    voiceMic: 'ready',
    voiceHeard: heardOf({ verdict: 'planned', said: SAID, partial: '' }),
    voicePlan: planOf({ status }),
    voiceHistory: variant === 'confirm' ? [] : [entryOf({ status })],
  });
};
