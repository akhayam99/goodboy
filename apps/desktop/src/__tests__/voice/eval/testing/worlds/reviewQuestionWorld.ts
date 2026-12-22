import {
  brandId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import type { CaseWorld, WorldParams } from './caseWorld';
import { reviewCaseOf } from './reviewCaseOf';

type Params = {
  readonly id: string;
  readonly sessionId: SessionId;
  readonly text: string;
};

const questionOf = ({ id, sessionId, text }: Params): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: id }),
  sessionId,
  text,
  suggestedAnswers: ['Fail with a 503', 'Accept with a warning'],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: brandId<IsoDateTime>({ value: '2026-12-15T10:10:00.000Z' }),
});

export const reviewQuestionWorld = ({ fx }: WorldParams): CaseWorld =>
  reviewCaseOf({
    state: {
      sessionOpenQuestions: {
        [fx.s2.id]: [
          {
            ...questionOf({
              id: 'question-retry',
              sessionId: fx.s2.id,
              text: 'Should exhausted retries fail or warn?',
            }),
            createdByAgentId: fx.a2.id,
          },
        ],
        [fx.s1.id]: [
          {
            ...questionOf({
              id: 'question-rounding',
              sessionId: fx.s1.id,
              text: 'Round each line or only the total?',
            }),
            createdByAgentId: fx.a1.id,
          },
        ],
      },
    },
  });
