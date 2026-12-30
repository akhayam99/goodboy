import type { VoiceHeard } from '../../../store/slices/voice/state';
import type { AppStore } from '../../../store/store';
import { homeAloudOf } from '../../home/voice/homeAloudOf';
import { homeDeck } from '../../home/voice/homeDeck';
import { isAnsweredAfterAsk } from '../isAnsweredAfterAsk';
import { isTurnHere } from '../isTurnHere';
import { FOUND_LINE } from '../loop/FOUND_LINE';
import { openChoiceOf } from '../openChoiceOf';
import { planHereOf } from '../planHereOf';
import { recentLanguagesOf } from '../thread/recentLanguagesOf';
import { replyLanguageOf } from '../thread/replyLanguageOf';
import { textLanguageOf } from '../thread/textLanguageOf';
import { answerHeadlineOf } from '../answerHeadlineOf';
import { heardTurnIdOf } from '../heardTurnIdOf';
import { appSentenceOf } from './appSentenceOf';
import { appSentencesOf } from './appSentencesOf';

export type ReplyTarget = {
  readonly heardId: string;
  readonly key: string;
  readonly markdown: string;
  readonly language: string | null;
  readonly isAsk: boolean;
  readonly isWhole?: boolean;
};

type Params = {
  readonly state: AppStore;
};

type HeardParams = Params & {
  readonly heard: VoiceHeard;
  readonly language: string | null;
};

type LanguageParams = Params & {
  readonly language: string | null;
};

type Line = Pick<ReplyTarget, 'key' | 'markdown' | 'isAsk' | 'isWhole'>;

const RUN_STARTS: ReadonlySet<string> = new Set(['session.start', 'session.startRun']);

const planLineOf = ({ state, language }: LanguageParams): Line | null => {
  const plan = planHereOf({ state });
  const step = plan?.steps.find((candidate) => candidate.status === 'needs');
  if (plan === null || plan.source !== 'voice' || step === undefined || step.pending === null) {
    return null;
  }
  return {
    key: `plan:${plan.id}:${step.index}:${step.pending.kind}`,
    markdown: appSentenceOf({ pending: step.pending, args: step.resolved, language }) ?? '',
    isAsk: true,
  };
};

const turnLineOf = ({ state, heard, language }: HeardParams): Line | null => {
  const turnId = heardTurnIdOf({ heard });
  const turn = state.voiceTurns[turnId];
  if (turn === undefined || turn.status === 'running' || !isTurnHere({ state, turnId })) {
    return null;
  }
  const open = openChoiceOf({ items: turn.items });
  if (open !== null) {
    return { key: `choice:${turn.id}:${open.at}`, markdown: open.choice.question, isAsk: true };
  }
  const answer = [...turn.items].reverse().find((item) => item.kind === 'answer');
  const line = { key: `answer:${turn.id}`, isAsk: false };
  const isAppEnglish =
    answer?.kind === 'answer' && answer.markdown === FOUND_LINE && language !== 'en';
  if (answer?.kind === 'answer' && !isAppEnglish) {
    return { ...line, markdown: answer.markdown };
  }
  const sentences = appSentencesOf({ language });
  const isStopped = turn.items.some((item) => item.kind === 'end' && item.isStopped === true);
  if (turn.status === 'failed' || isStopped) {
    return { ...line, markdown: sentences?.failed ?? '' };
  }
  if (turn.status !== 'done') {
    return null;
  }
  if (turn.steps.some((step) => step.status === 'done' && RUN_STARTS.has(step.commandId))) {
    return { ...line, markdown: sentences?.started ?? '' };
  }
  if (turn.steps.some((step) => step.status === 'done' && step.commandId === 'home.read')) {
    const card = homeDeck.card({ state });
    return card === null ? null : { ...line, markdown: homeAloudOf({ card }), isWhole: true };
  }
  const headline = language === 'en' ? answerHeadlineOf({ turn }) : null;
  return headline === null ? null : { ...line, markdown: headline };
};

const modelLineOf = ({ state, heard, language }: HeardParams): Line | null => {
  const sentences = appSentencesOf({ language });
  if (heard.verdict === 'notUnderstood') {
    return heard.question === undefined
      ? { key: `missed:${heard.id}`, markdown: sentences?.missed ?? '', isAsk: false }
      : { key: `asked:${heard.id}`, markdown: heard.question, isAsk: true };
  }
  if (heard.verdict === 'failed') {
    return { key: `failed:${heard.id}`, markdown: sentences?.failed ?? '', isAsk: false };
  }
  return heard.verdict === 'planned' ? turnLineOf({ state, heard, language }) : null;
};

export const replyTargetOf = ({ state }: Params): ReplyTarget | null => {
  const heard = state.voiceHeard;
  if (
    heard === null ||
    heard.source !== 'voice' ||
    heard.verdict === 'working' ||
    heard.verdict === 'listening' ||
    state.voiceDictation !== null ||
    state.voiceSpoken.length > 0
  ) {
    return null;
  }
  const language = replyLanguageOf({
    said: heard.said,
    language: heard.language,
    recent: recentLanguagesOf({ state, turnId: heard.id }),
  });
  const turn = state.voiceTurns[heardTurnIdOf({ heard })] ?? null;
  const isAnswered = isAnsweredAfterAsk({ plan: planHereOf({ state }), turn });
  const asked = isAnswered ? null : planLineOf({ state, language });
  const line = asked ?? modelLineOf({ state, heard, language });
  if (line === null) {
    return null;
  }
  const written = textLanguageOf({ text: line.markdown });
  return { ...line, heardId: heard.id, language: written ?? language };
};
