import type { AgentId, OpenQuestionId, SessionId } from '@goodboy/types';

export type HeldAnswer = Readonly<{
  questionId: OpenQuestionId;
  sessionId: SessionId;
  askerId: AgentId | null;
  questionText: string;
  answer: string;
  ownText: string;
  ticks: ReadonlyArray<string>;
  heldAtMs: number;
  phase: 'held' | 'sending';
}>;

export type UndoneAnswer = Readonly<{
  questionId: OpenQuestionId;
  sessionId: SessionId;
  atMs: number;
}>;
