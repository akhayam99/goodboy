import type { ProviderRunId, TurnEvent } from '@goodboy/types';

export type DecisionNoteItem = {
  kind: 'decision_note';
  key: string;
  message: string;
  runId: ProviderRunId;
  isAboutMemory?: true;
};

type Params = {
  readonly event: Extract<TurnEvent, { kind: 'decision_note' }>;
  readonly key: string;
};

export const decisionNoteItemOf = ({ event, key }: Params): DecisionNoteItem => ({
  kind: 'decision_note',
  key,
  message: event.message,
  runId: event.runId,
  ...(event.memory !== undefined && { isAboutMemory: true }),
});
