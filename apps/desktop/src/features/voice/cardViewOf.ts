import type { ProviderId } from '@goodboy/types';
import type { Plan } from '../commands/plan';
import type {
  VoiceHeard,
  VoiceListenNote,
  VoiceMic,
  VoiceSpoken,
  VoiceTurnEntry,
} from '../../store/slices/voice/state';
import { cardKeyOf } from './cardKeyOf';
import { doneTextOf } from './doneTextOf';
import { NOT_UNDERSTOOD } from './historyOutcomeOf';
import { canRepeatTurnOf } from './canRepeatTurnOf';
import { historyActionOf } from './historyActionOf';
import { noticeCardOf } from './noticeCardOf';
import { openChoiceOf } from './openChoiceOf';
import { UNHEARD_LINE } from './unheardLine';
import { unloadedTextOf } from './unloadedTextOf';

const MAX_CHOICES = 3;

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
  | { readonly kind: 'working'; readonly said: string }
  | {
      readonly kind: 'question';
      readonly source: 'plan' | 'turn';
      readonly id: string;
      readonly stepIndex: number;
      readonly sentence: string;
      readonly options: ReadonlyArray<string>;
    }
  | {
      readonly kind: 'confirm';
      readonly id: string;
      readonly stepIndex: number;
      readonly sentence: string;
      readonly verb: string;
      readonly reason?: 'outsideText';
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
      sentence: step.pending.text,
      verb: step.pending.verb,
      ...(step.pending.reason === undefined ? {} : { reason: step.pending.reason }),
    };
  }
  return {
    kind: 'question',
    source: 'plan',
    id: plan.id,
    stepIndex: step.index,
    sentence: step.pending.question,
    options: step.pending.candidates.slice(0, MAX_CHOICES).map((candidate) => candidate.label),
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
  readonly standIn: string | null;
};

const endsOf = ({ turn }: EndsParams): Ends => {
  let answer: string | null = null;
  let end: string | null = null;
  let standIn: string | null = null;
  for (const item of turn.items) {
    if (item.kind === 'answer') {
      answer = item.markdown;
    }
    if (item.kind === 'end') {
      end = item.text;
    }
    if (item.kind === 'standIn') {
      standIn = item.text;
    }
  }
  return { answer, end, standIn };
};

const turnOutcomeOf = ({ turn }: TurnParams): CardView | null => {
  if (turn === null || turn.status === 'running') {
    return null;
  }
  const { answer, end, standIn } = endsOf({ turn });
  const swapped = standIn === null ? {} : { standIn };
  if (answer !== null) {
    return { kind: 'answer', id: turn.id, markdown: answer, ...swapped };
  }
  if (turn.status !== 'done') {
    return null;
  }
  const actions = turn.steps.filter((step) => step.status === 'done');
  const lone = actions.length === 1 ? actions[0] : undefined;
  const line =
    lone !== undefined && end === null
      ? (doneTextOf({ text: lone.text }) ?? lone.text)
      : (end ?? '');
  if (line === '') {
    return null;
  }
  return {
    kind: 'done',
    id: turn.id,
    line,
    canUndo: historyActionOf({ entry: turn }) === 'undo',
    ...swapped,
  };
};

type HeardParams = {
  readonly heard: VoiceHeard;
  readonly mic: VoiceMic;
  readonly turn: VoiceTurnEntry | null;
};

const heardCardOf = ({ heard, mic, turn }: HeardParams): CardView => {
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
      ...(heard.failure?.cause.kind === 'authentication' && { signIn: heard.failure.providerId }),
    };
  }
  if (heard.verdict === 'notUnderstood') {
    return { kind: 'answer', id: heard.id, markdown: heard.question ?? NOT_UNDERSTOOD };
  }
  if (turn !== null && turn.status === 'running') {
    return { kind: 'working', said: heard.said };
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
};

const spokenCardOf = ({ spoken }: SpokenParams): CardView | null =>
  spoken === null || (spoken.said === '' && spoken.pendingWords === '')
    ? null
    : { kind: 'live', said: spoken.said, pendingWords: spoken.pendingWords };

const phraseCardOf = ({ heard, mic, turn, spoken }: PhraseParams): CardView => {
  const current = heard === null ? NONE : heardCardOf({ heard, mic, turn });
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
  const ask = planAskOf({ plan }) ?? turnChoiceOf({ turn: choiceTurn });
  const phrase = phraseCardOf({ heard, mic, turn: heardTurn, spoken });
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
