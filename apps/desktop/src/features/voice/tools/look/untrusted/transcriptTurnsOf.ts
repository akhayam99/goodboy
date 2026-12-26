import type { TurnEvent } from '@goodboy/types';

type Params = {
  readonly events: ReadonlyArray<TurnEvent>;
};

type TranscriptTurn = {
  readonly role: 'user' | 'assistant';
  readonly text: string;
};

export const transcriptTurnsOf = ({ events }: Params): ReadonlyArray<TranscriptTurn> => {
  const turns: TranscriptTurn[] = [];
  for (const event of events) {
    if (event.kind === 'user_text' || event.kind === 'operator_text') {
      turns.push({ role: 'user', text: event.text });
      continue;
    }
    if (event.kind !== 'assistant_text') {
      continue;
    }
    const last = turns.at(-1);
    if (last?.role === 'assistant') {
      turns[turns.length - 1] = { role: 'assistant', text: `${last.text}${event.delta}` };
      continue;
    }
    turns.push({ role: 'assistant', text: event.delta });
  }
  return turns.filter((turn) => turn.text.trim() !== '');
};
