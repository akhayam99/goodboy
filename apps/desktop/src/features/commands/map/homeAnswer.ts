import { DECISION_KEYS_AFTER_MS } from '../../decisions/decisionKeyActionOf';
import { homeAnswersOf } from '../../home/voice/homeAnswersOf';
import { homeDeck } from '../../home/voice/homeDeck';
import { replyOptionOf } from '../../voice/replyOptionOf';
import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

type AnswerArgs = {
  readonly number: number;
};

type Params = {
  readonly state: AppStore;
  readonly args: AnswerArgs;
};

const NONE_OPEN = 'No question with that answer is open on Home.';

const answerTextOf = ({ state, args }: Params): string | null =>
  homeAnswersOf({ card: homeDeck.card({ state }) })[args.number - 1] ?? null;

const isInViewSinceSpeech = ({ state }: Pick<Params, 'state'>): boolean => {
  const inViewSinceMs = homeDeck.card({ state })?.inViewSinceMs() ?? null;
  const startedAtMs = state.voiceHeard?.startedAtMs;
  return (
    inViewSinceMs !== null &&
    startedAtMs !== undefined &&
    startedAtMs >= inViewSinceMs + DECISION_KEYS_AFTER_MS
  );
};

export const HOME_ANSWER: AnyVoiceCommand = commandFromStoreWrite<AnswerArgs>({
  command: {
    id: 'home.answer',
    area: 'lead',
    page: { place: 'home' },
    args: { number: { kind: 'number' } },
    effect: 'send',
    risk: 'confirm',
    undo: 'toast',
    verb: 'Answer',
    canRunWhenSaid: true,
    isHeldKeyOnly: true,
    isSaid: ({ args, state, said }) =>
      isInViewSinceSpeech({ state }) &&
      replyOptionOf({ text: said, options: homeAnswersOf({ card: homeDeck.card({ state }) }) }) ===
        args.number - 1,
    phrases: {
      it: ['rispondi con la prima risposta', 'scegli la seconda risposta'],
      en: ['answer with the first option', 'pick the second answer'],
    },
    pre: ({ args, state }) =>
      answerTextOf({ state, args }) === null ? { reason: NONE_OPEN } : null,
    seen: ({ state }): ResolvedArgs => {
      const question = homeDeck.card({ state })?.question ?? null;
      return question === null ? {} : { question: question.id };
    },
    quote: ({ args, state }) => answerTextOf({ state, args }),
    describe: ({ args, state }) => `Answer "${answerTextOf({ state, args }) ?? ''}"`,
    run: async ({ args, env, seen }) => {
      const state = env.getState();
      const card = homeDeck.card({ state });
      const answer = answerTextOf({ state, args });
      if (card === null || card.question === null || answer === null) {
        return { isOk: false, reason: NONE_OPEN };
      }
      if (seenTextOf({ seen, name: 'question' }) !== card.question.id) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const isHeld = state.holdAnswer({
        sessionId: card.sessionId,
        question: card.question,
        answer,
      });
      return isHeld
        ? { isOk: true, touched: [{ kind: 'session', id: card.sessionId }] }
        : { isOk: false, reason: 'That question already has an answer on its way.' };
    },
  },
});
