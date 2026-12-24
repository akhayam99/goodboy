import { untrustedBlock } from '../untrustedBlock';
import { stampOf } from './stampOf';
import { turnLineOf } from './turnLineOf';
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
    ...context.turns.map((turn, index) =>
      turnLineOf({ turn, isNewest: index === context.turns.length - 1, isForSummary: false }),
    ),
  ];
  if (lines.length === 0) {
    return [];
  }
  const now = context.now === undefined ? null : stampOf({ at: context.now });
  return [
    'Conversation so far, oldest turn first:',
    untrustedBlock({ source: 'the conversation so far', text: lines.join('\n') }),
    ...(now === null ? [] : [`Now: ${now}`]),
    '',
  ];
};
