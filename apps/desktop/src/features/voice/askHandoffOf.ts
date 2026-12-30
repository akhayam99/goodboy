import type { SessionId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import type { VoiceTurnEntry } from '../../store/slices/voice/state';
import { phraseKindOf } from './phraseKindOf';

type Params = {
  readonly turn: VoiceTurnEntry;
};

export type AskHandoff = {
  readonly sessionId: SessionId;
  readonly question: string;
};

const NO_STARTS: ReadonlySet<string> = new Set();

export const askHandoffOf = ({ turn }: Params): AskHandoff | null => {
  const place = turn.place.refs[0];
  if (place === undefined || place.kind !== 'session' || turn.status !== 'done') {
    return null;
  }
  const hasAnswer = turn.items.some((item) => item.kind === 'answer');
  const hasWork = turn.items.some(
    (item) => item.kind === 'read' || item.kind === 'action' || item.kind === 'consent',
  );
  const read = phraseKindOf({ starts: NO_STARTS, text: turn.said, hasSearchResults: false });
  if (!hasAnswer || hasWork || read?.kind !== 'ask') {
    return null;
  }
  return { sessionId: brandId<SessionId>({ value: place.id }), question: turn.said };
};
