import type { AgentId, BrowserStep, BrowserStepFacts, SessionId } from '@goodboy/types';

export type BrowserStepNote = BrowserStepFacts & {
  readonly sessionId: SessionId;
  readonly tabId: string;
  readonly runId: string | null;
  readonly at: number;
};

export type NoteStepParams = {
  readonly note: BrowserStepNote;
};

export type NoteOpenedParams = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly tabId: string;
  readonly generation: number;
  readonly site: string;
  readonly at: number;
};

export type LoadStepsParams = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export type KeepStepParams = LoadStepsParams & {
  readonly step: BrowserStep;
};
