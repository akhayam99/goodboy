import type { AppStore } from '../../../../../store/store';
import { transcriptTurnsOf } from './transcriptTurnsOf';
import { notAvailableOf } from './notAvailableOf';
import { tailReadOf } from './tailReadOf';
import { UNTRUSTED_CAPS } from './untrustedCaps';
import type { UntrustedRead } from './untrustedRead';

type Params = {
  readonly state: Pick<AppStore, 'transcripts' | 'sessionPhaseRuns'>;
  readonly agentId: string | null;
};

const SOURCE = 'agent transcript';

export const lookTranscript = ({ state, agentId }: Params): UntrustedRead => {
  if (agentId === null) {
    return notAvailableOf({ source: SOURCE, reason: "That handle isn't an agent." });
  }
  const isKnown = Object.values(state.sessionPhaseRuns).some((agents) =>
    (agents ?? []).some((agent) => agent.id === agentId),
  );
  const messages = isKnown ? transcriptTurnsOf({ events: state.transcripts[agentId] ?? [] }) : [];
  if (messages.length === 0) {
    return notAvailableOf({ source: SOURCE, reason: 'That agent has no messages yet.' });
  }
  const text = messages.map((message) => `${message.role}: ${message.text}`).join('\n');
  const tail = tailReadOf({ text, lineCount: UNTRUSTED_CAPS.transcriptLines });
  return {
    text: tail.text,
    source: SOURCE,
    isTruncated: tail.isTruncated,
    concluded: `Transcript: last ${tail.lineCount} lines of ${messages.length} messages`,
  };
};
