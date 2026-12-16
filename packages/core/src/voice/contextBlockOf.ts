import { untrustedBlock } from '../untrustedBlock';
import type { VoiceContext } from './voiceTypes';

type Params = {
  readonly context: VoiceContext | undefined;
};

export const contextBlockOf = ({ context }: Params): ReadonlyArray<string> => {
  if (context === undefined) {
    return [];
  }
  const lines = [
    ...(context.summary.trim() === '' ? [] : [`Summary: ${context.summary.trim()}`]),
    ...(context.focus.length === 0
      ? []
      : [
          `Talking about, newest first: ${context.focus
            .map((ref) => `${ref.label} (${ref.kind})`)
            .join('; ')}`,
        ]),
    ...context.turns.map(
      (turn) => `Turn: said ${JSON.stringify(turn.said)}, did "${turn.headline}", ${turn.outcome}`,
    ),
  ];
  if (lines.length === 0) {
    return [];
  }
  return [
    'Conversation so far:',
    untrustedBlock({ source: 'the conversation so far', text: lines.join('\n') }),
    '',
  ];
};
