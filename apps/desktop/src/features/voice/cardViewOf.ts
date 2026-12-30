import type { ProviderId, VoiceTurnItem } from '@goodboy/types';
import type { Plan } from '../commands/plan';
import type {
  VoiceHeard,
  VoiceListenNote,
  VoiceMic,
  VoiceSpoken,
  VoiceTurnEntry,
} from '../../store/slices/voice/state';
import { answerHeadlineOf } from './answerHeadlineOf';
import { askQuestionOf } from './askQuestionOf';
import { canUndoWholeTurnOf } from './canUndoWholeTurnOf';
import { cardKeyOf } from './cardKeyOf';
import { cardStepsOf, type CardSteps } from './cardStepsOf';
import { doingTextOf } from './doingTextOf';
import { doneTextOf } from './doneTextOf';
import { foldedLineOf } from './foldedLineOf';
import { NOT_UNDERSTOOD } from './historyOutcomeOf';
import { canRepeatTurnOf } from './canRepeatTurnOf';
import { isAnsweredAfterAsk } from './isAnsweredAfterAsk';
import { noticeCardOf } from './noticeCardOf';
import { openChoiceOf } from './openChoiceOf';
import { UNHEARD_LINE } from './unheardLine';
import { unloadedTextOf } from './unloadedTextOf';

const MAX_CHOICES = 3;

type ConsentTurnItem = Extract<VoiceTurnItem, { readonly kind: 'consent' }>;

export type NoticeCard = {
  readonly kind: 'notice';
  readonly id: string;
  readonly line: string;
  readonly action: 'openSettings' | null;
};

export type CardView =
  | NoticeCard
  | { readonly kind: 'none' }
  | { readonly kind: 'listening' }
  | {
      readonly kind: 'live';
      readonly said: string;
      readonly pendingWords: string;
      readonly note?: string;
    }
  | {
      readonly kind: 'working';
      readonly said: string;
      readonly doing?: string;
      readonly steps?: CardSteps;
    }
  | {
      readonly kind: 'question';
      readonly source: 'plan' | 'turn';
      readonly id: string;
      readonly stepIndex: number;
      readonly sentence: string;
      readonly options: ReadonlyArray<string>;
      readonly details?: ReadonlyArray<string | null>;
      readonly steps?: CardSteps;
    }
  | {
      readonly kind: 'confirm';
      readonly id: string;
      readonly stepIndex: number;
      readonly sentence: string;
      readonly verb: string;
      readonly reason?: 'outsideText';
      readonly steps?: CardSteps;
    }
  | {
      readonly kind: 'done';
      readonly id: string;
      readonly line: string;
      readonly canUndo: boolean;
      readonly standIn?: string;
    }
  | {
      readonly kind: 'answer';
      readonly id: string;
      readonly markdown: string;
      readonly standIn?: string;
    }
  | {
      readonly kind: 'consent';
      readonly id: string;
      readonly sentence: string;
      readonly item: ConsentTurnItem;
    }
  | {
      readonly kind: 'failed';
      readonly id: string;
      readonly reason: string;
      readonly retry: 'turn' | 'phrase' | null;
      readonly signIn?: ProviderId;
    }
  | { readonly kind: 'unheard'; readonly id: string; readonly line: string };

type Params = {
  readonly mic: VoiceMic;
  readonly isListeningOn: boolean;
  readonly heard: VoiceHeard | null;
  readonly plan: Plan | null;
  readonly heardTurn: VoiceTurnEntry | null;
  readonly choiceTurn: VoiceTurnEntry | null;
  readonly spoken: VoiceSpoken | null;
  readonly dismissedKey: string | null;
  readonly note: VoiceListenNote | null;
  readonly noticeDismissedKey: string | null;
};

const NONE: CardView = { kind: 'none' };

type PlanParams = {
  readonly plan: Plan | null;
};

type StepsField = {
  readonly steps?: CardSteps;
};

const stepsFieldOf = ({ plan }: PlanParams): StepsField => {
  const steps = plan === null ? null : cardStepsOf({ plan });
  return steps === null || steps.rows.length === 0 ? {} : { steps };
};

const planAskOf = ({ plan }: PlanParams): CardView | null => {
  const step = plan?.steps.find((candidate) => candidate.status === 'needs');
  if (plan === null || step === undefined || step.pending === null) {
    return null;
  }
  if (step.pending.kind === 'confirm') {
    return {
      kind: 'confirm',
      id: plan.id,
      stepIndex: step.index,
      sentence: askQuestionOf({ pending: step.pending }),
      verb: step.pending.verb,
      ...stepsFieldOf({ plan }),
      ...(step.pending.reason === undefined ? {} : { reason: step.pending.reason }),
    };
  }
  const shown = step.pending.candidates.slice(0, MAX_CHOICES);
  return {
    kind: 'question',
    source: 'plan',
    id: plan.id,
    stepIndex: step.index,
    sentence: step.pending.question,
    options: shown.map((candidate) => candidate.label),
    ...(shown.some((candidate) => candidate.detail !== null)
      ? { details: shown.map((candidate) => candidate.detail) }
      : {}),
    ...stepsFieldOf({ plan }),
  };
};

type TurnParams = {
  readonly turn: VoiceTurnEntry | null;
};

const turnChoiceOf = ({ turn }: TurnParams): CardView | null => {
  const open = turn === null ? null : openChoiceOf({ items: turn.items });
  if (turn === null || open === null) {
    return null;
  }
  return {
    kind: 'question',
    source: 'turn',
    id: turn.id,
    stepIndex: 0,
    sentence: open.choice.question,
    options: open.choice.options.slice(0, MAX_CHOICES),
  };
};

type EndsParams = {
  readonly turn: VoiceTurnEntry;
};

type Ends = {
  readonly answer: string | null;
  readonly end: string | null;
  readonly isStopped: boolean;
  readonly standIn: string | null;
};

const endsOf = ({ turn }: EndsParams): Ends => {
  let answer: string | null = null;
  let end: string | null = null;
  let isStopped = false;
  let standIn: string | null = null;
  for (const item of turn.items) {
    if (item.kind === 'answer') {
      answer = item.markdown;
    }
    if (item.kind === 'end') {
      end = item.text;
      isStopped = item.isStopped === true;
    }
    if (item.kind === 'standIn') {
      standIn = item.text;
    }
  }
  return { answer, end, isStopped, standIn };
};

const turnOutcomeOf = ({ turn }: TurnParams): CardView | null => {
  if (turn === null || turn.status === 'running') {
    return null;
  }
  const { answer: said, end, isStopped, standIn } = endsOf({ turn });
  const answer = said ?? answerHeadlineOf({ turn });
  const swapped = standIn === null ? {} : { standIn };
  const consent = turn.items.find((item) => item.kind === 'consent');
  if (answer !== null && consent !== undefined) {
    return { kind: 'consent', id: turn.id, sentence: answer, item: consent };
  }
  if (answer !== null) {
    return { kind: 'answer', id: turn.id, markdown: answer, ...swapped };
  }
  const hasFailed = isStopped || (turn.status === 'failed' && turn.steps.length === 0);
  if (hasFailed && end !== null) {
    return {
      kind: 'failed',
      id: turn.id,
      reason: end,
      retry: canRepeatTurnOf({ entry: turn }) ? 'turn' : null,
    };
  }
  if (turn.status !== 'done') {
    return null;
  }
  const actions = turn.steps.filter((step) => step.status === 'done');
  const lone = actions.length === 1 ? actions[0] : undefined;
  const line =
    lone !== undefined && end === null
      ? (doneTextOf({ text: lone.text }) ?? lone.text)
      : (foldedLineOf({ turn }) ?? end ?? '');
  if (line === '') {
    return null;
  }
  return {
    kind: 'done',
    id: turn.id,
    line,
    canUndo: canUndoWholeTurnOf({ turn }),
    ...swapped,
  };
};

type HeardParams = {
  readonly heard: VoiceHeard;
  readonly mic: VoiceMic;
  readonly turn: VoiceTurnEntry | null;
  readonly plan: Plan | null;
};

type WorkingParams = {
  readonly said: string;
  readonly plan: Plan | null;
};

const workingCardOf = ({ said, plan }: WorkingParams): CardView => {
  const running = plan?.steps.find((step) => step.status === 'running');
  const doing = running?.describe ?? null;
  return {
    kind: 'working',
    said,
    ...(doing === null ? {} : { doing: doingTextOf({ text: doing }) ?? doing }),
    ...stepsFieldOf({ plan }),
  };
};

const heardCardOf = ({ heard, mic, turn, plan }: HeardParams): CardView => {
  if (heard.verdict === 'working') {
    return { kind: 'working', said: heard.said };
  }
  if (heard.verdict === 'listening') {
    if (mic !== 'listening') {
      return { kind: 'working', said: heard.said };
    }
    return heard.said === '' && heard.pendingWords === ''
      ? { kind: 'listening' }
      : { kind: 'live', said: heard.said, pendingWords: heard.pendingWords };
  }
  if (heard.verdict === 'unloaded') {
    return {
      kind: 'failed',
      id: heard.id,
      reason: unloadedTextOf({ said: heard.said }),
      retry: 'phrase',
    };
  }
  if (heard.verdict === 'unheard') {
    return { kind: 'unheard', id: heard.id, line: UNHEARD_LINE };
  }
  if (heard.verdict === 'failed') {
    return {
      kind: 'failed',
      id: heard.id,
      reason: heard.error ?? turn?.outcome ?? 'It did not work.',
      retry: turn !== null && canRepeatTurnOf({ entry: turn }) ? 'turn' : null,
      ...(heard.failure?.signIn != null && { signIn: heard.failure.signIn }),
    };
  }
  if (heard.verdict === 'notUnderstood') {
    return { kind: 'answer', id: heard.id, markdown: heard.question ?? NOT_UNDERSTOOD };
  }
  if (turn !== null && turn.status === 'running') {
    return workingCardOf({ said: heard.said, plan: plan?.id === turn.id ? plan : null });
  }
  return turnOutcomeOf({ turn }) ?? NONE;
};

type SpokenParams = {
  readonly spoken: VoiceSpoken | null;
};

type PhraseParams = SpokenParams & {
  readonly heard: VoiceHeard | null;
  readonly mic: VoiceMic;
  readonly turn: VoiceTurnEntry | null;
  readonly plan: Plan | null;
};

const spokenCardOf = ({ spoken }: SpokenParams): CardView | null =>
  spoken === null || (spoken.said === '' && spoken.pendingWords === '')
    ? null
    : { kind: 'live', said: spoken.said, pendingWords: spoken.pendingWords };

const phraseCardOf = ({ heard, mic, turn, plan, spoken }: PhraseParams): CardView => {
  const current = heard === null ? NONE : heardCardOf({ heard, mic, turn, plan });
  if (current.kind === 'working' || current.kind === 'live' || heard?.verdict === 'listening') {
    return current;
  }
  return spokenCardOf({ spoken }) ?? current;
};

export const cardViewOf = ({
  mic,
  isListeningOn,
  heard,
  plan,
  heardTurn,
  choiceTurn,
  spoken,
  dismissedKey,
  note,
  noticeDismissedKey,
}: Params): CardView => {
  const notice = noticeCardOf({ mic, note, dismissedKey: noticeDismissedKey });
  const phrase = phraseCardOf({ heard, mic, turn: heardTurn, plan, spoken });
  const isPhraseFirst =
    heard?.verdict === 'working' ||
    (phrase.kind === 'answer' &&
      isAnsweredAfterAsk({ plan, turn: heardTurn }) &&
      cardKeyOf({ view: phrase }) !== dismissedKey);
  const ask = isPhraseFirst ? null : (planAskOf({ plan }) ?? turnChoiceOf({ turn: choiceTurn }));
  if (ask === null && notice !== null && phrase.kind === 'live') {
    return { ...phrase, note: notice.line };
  }
  if (ask === null && notice !== null && phrase.kind === 'listening') {
    return { kind: 'live', said: '', pendingWords: '', note: notice.line };
  }
  if (ask === null && notice !== null && phrase.kind !== 'working') {
    return notice;
  }
  const view = ask ?? phrase;
  if (view.kind === 'listening' || (view.kind !== 'none' && cardKeyOf({ view }) !== dismissedKey)) {
    return view;
  }
  return isListeningOn ? { kind: 'listening' } : NONE;
};
