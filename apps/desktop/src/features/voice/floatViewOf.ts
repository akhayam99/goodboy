import { CONFIRM_EXPIRED } from './confirmExpired';
import type { Answer } from '../commands/answer';
import type { NearCommand } from '../commands/nearCommand';
import type { Plan } from '../commands/plan';
import type { AnyVoiceCommand } from '../commands/voiceCommand';
import type {
  VoiceDictation,
  VoiceHeard,
  VoiceTurnEntry,
  VoiceMic,
} from '../../store/slices/voice/state';
import { answerOfPlan } from './answerOfPlan';
import { canRepeatTurnOf } from './canRepeatTurnOf';
import { historyActionOf } from './historyActionOf';
import { NOT_UNDERSTOOD } from './historyOutcomeOf';
import { pillViewOf } from './pillViewOf';
import { UNHEARD_LINE } from './unheardLine';

export type FloatLineAction =
  | { readonly kind: 'none' }
  | { readonly kind: 'undo'; readonly entryId: string }
  | { readonly kind: 'askAgain'; readonly entryId: string }
  | { readonly kind: 'retryEntry'; readonly entryId: string }
  | { readonly kind: 'retryStep'; readonly planId: string; readonly stepIndex: number };

export type FloatLineTone = 'done' | 'failed' | 'undone';

export type FloatMiss = {
  readonly heardId: string;
  readonly said: string;
  readonly nearest: ReadonlyArray<NearCommand>;
};

export type FloatView =
  | { readonly kind: 'none' }
  | { readonly kind: 'listening'; readonly said: string; readonly pendingWords: number }
  | { readonly kind: 'working'; readonly said: string }
  | {
      readonly kind: 'dictating';
      readonly name: string;
      readonly said: string;
      readonly pendingWords: number;
    }
  | { readonly kind: 'unloaded'; readonly heardId: string; readonly said: string }
  | { readonly kind: 'plan'; readonly plan: Plan }
  | { readonly kind: 'choice'; readonly turnId: string }
  | {
      readonly kind: 'answer';
      readonly plan: Plan;
      readonly answer: Answer;
      readonly stepIndex: number;
    }
  | {
      readonly kind: 'line';
      readonly tone: FloatLineTone;
      readonly text: string;
      readonly action: FloatLineAction;
      readonly miss?: FloatMiss;
    };

type Params = {
  readonly floatId: string | null;
  readonly isVoicePage: boolean;
  readonly mic: VoiceMic;
  readonly heard: VoiceHeard | null;
  readonly dictation: VoiceDictation | null;
  readonly plan: Plan | null;
  readonly history: ReadonlyArray<VoiceTurnEntry>;
  readonly openChoiceTurnId: string | null;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type PlanLineParams = {
  readonly plan: Plan;
  readonly entry: VoiceTurnEntry | undefined;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const NONE: FloatView = { kind: 'none' };
const NO_ACTION: FloatLineAction = { kind: 'none' };

const planLineOf = ({ plan, entry, commands }: PlanLineParams): FloatView => {
  if (entry?.status === 'undone') {
    return { kind: 'line', tone: 'undone', text: entry.outcome, action: NO_ACTION };
  }
  if (plan.status === 'failed') {
    const failed = plan.steps.find((step) => step.status === 'failed');
    const text = failed?.reason ?? entry?.outcome ?? 'Stopped';
    const action: FloatLineAction =
      failed === undefined
        ? NO_ACTION
        : { kind: 'retryStep', planId: plan.id, stepIndex: failed.index };
    return { kind: 'line', tone: 'failed', text, action };
  }
  const isKnown = plan.steps.every((step) =>
    commands.some((command) => command.id === step.commandId),
  );
  const text = isKnown && entry !== undefined ? entry.outcome : `“${plan.utterance}”`;
  const canUndo = entry !== undefined && historyActionOf({ entry }) === 'undo';
  const action: FloatLineAction = canUndo ? { kind: 'undo', entryId: plan.id } : NO_ACTION;
  return { kind: 'line', tone: 'done', text, action };
};

export const floatViewOf = ({
  floatId,
  isVoicePage,
  mic,
  heard,
  dictation,
  plan,
  history,
  openChoiceTurnId,
  commands,
}: Params): FloatView => {
  const pill = pillViewOf({ floatId, isVoicePage, mic, heard, dictation });
  if (pill !== null || heard === null) {
    return pill ?? NONE;
  }
  if (openChoiceTurnId === heard.id && plan?.status !== 'needs') {
    return { kind: 'choice', turnId: openChoiceTurnId };
  }
  if ((heard.verdict === 'unheard' || heard.verdict === 'failed') && plan?.status === 'needs') {
    return { kind: 'plan', plan };
  }
  if (heard.verdict === 'unheard') {
    return { kind: 'line', tone: 'failed', text: UNHEARD_LINE, action: NO_ACTION };
  }
  if (heard.verdict === 'failed') {
    return { kind: 'line', tone: 'failed', text: heard.error ?? UNHEARD_LINE, action: NO_ACTION };
  }
  if (heard.verdict === 'notUnderstood') {
    const canRepeat = history.some((entry) => entry.id === heard.id && canRepeatTurnOf({ entry }));
    return {
      kind: 'line',
      tone: 'failed',
      text:
        heard.question === undefined
          ? `“${heard.said}”: ${NOT_UNDERSTOOD}.`
          : `“${heard.said}”: ${heard.question}`,
      action: canRepeat ? { kind: 'retryEntry', entryId: heard.id } : NO_ACTION,
      ...(heard.question === undefined && heard.nearest !== undefined
        ? { miss: { heardId: heard.id, said: heard.said, nearest: heard.nearest } }
        : {}),
    };
  }
  if (heard.verdict !== 'planned') {
    return NONE;
  }
  if (plan === null) {
    return { kind: 'working', said: heard.said };
  }
  if (plan.status === 'needs' || plan.status === 'running') {
    return { kind: 'plan', plan };
  }
  if (plan.status === 'cancelled') {
    if (!plan.steps.some((step) => step.reason === CONFIRM_EXPIRED)) {
      return NONE;
    }
    const canRepeat = history.some((entry) => entry.id === plan.id && canRepeatTurnOf({ entry }));
    return {
      kind: 'line',
      tone: 'failed',
      text: CONFIRM_EXPIRED,
      action: canRepeat ? { kind: 'askAgain', entryId: plan.id } : NO_ACTION,
    };
  }
  const found = plan.status === 'done' ? answerOfPlan({ plan }) : null;
  if (found !== null) {
    return { kind: 'answer', plan, answer: found.answer, stepIndex: found.stepIndex };
  }
  const entry = history.find((candidate) => candidate.id === plan.id);
  return planLineOf({ plan, entry, commands });
};
