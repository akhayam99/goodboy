import { brandId, type OpenQuestionId } from '@goodboy/types';
import { openQuestionFor } from '../../../../../features/workspace/testing/sessionColumn';
import { homeDeck } from '../../../../../features/home/voice/homeDeck';
import type { WorldBuilder } from './caseWorld';

export const homeWorld: WorldBuilder = ({ fx, commandId }) => {
  if (!commandId.startsWith('home.')) {
    return null;
  }
  const question = {
    ...openQuestionFor({ sessionId: fx.s2.id }),
    id: brandId<OpenQuestionId>({ value: 'question-home' }),
    text: 'Round each line, or only the total?',
    suggestedAnswers: ['Each line', 'Only the total'],
  };
  return {
    state: {
      currentSessionId: null,
      settings: { 'voice.reply': 'true' },
      sessionOpenQuestions: { [fx.s2.id]: [question] },
      answerOpenQuestions: async () => undefined,
    },
    invoke: {},
    warm: async () => {
      homeDeck.show({
        card: {
          sessionId: fx.s2.id,
          kind: 'question',
          headline: question.text,
          question,
          inViewSinceMs: () => 0,
          step: () => true,
        },
      });
    },
  };
};
