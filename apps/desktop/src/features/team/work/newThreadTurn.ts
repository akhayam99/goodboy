import type { TeamChatTurn } from './teamChatTypes';

type Params = {
  readonly id: string;
  readonly question: string;
};

const READING = 'Reading the thread';

export const newThreadTurn = ({ id, question }: Params): TeamChatTurn => ({
  id,
  question,
  status: 'running',
  runId: null,
  reading: READING,
  answer: null,
  sources: [],
  readers: [],
  spend: { usd: null, tokens: null },
  isAtLimit: false,
  hasMeeting: false,
  error: null,
  check: null,
  look: null,
});
