import type { AgentId, SessionId } from '@goodboy/types';
import type { TranscriptItem } from '../../utils/transcript-items';
import { DecisionNoteRow } from './DecisionNoteRow';
import { MemoryNoteRow } from './MemoryNoteRow';

type Props = {
  readonly item: Extract<TranscriptItem, { kind: 'decision_note' }>;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
};

export const TranscriptNote = ({ item, sessionId, agentId }: Props) => {
  if (item.isAboutMemory === true) {
    return <MemoryNoteRow message={item.message} sessionId={sessionId} agentId={agentId} />;
  }
  return <DecisionNoteRow message={item.message} />;
};
