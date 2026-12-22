import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export const questionOf = ({ sessionId, agentId }: Params): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: 'question-old-table' }),
  sessionId,
  createdByAgentId: agentId,
  text: 'Keep the old webhook table or drop it?',
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: brandId<IsoDateTime>({ value: '2026-12-15T10:05:00.000Z' }),
});
