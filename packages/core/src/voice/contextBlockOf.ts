import { untrustedBlock } from '../untrustedBlock';
import { cutText } from './cutText';
import { newestLinesOf } from './newestLinesOf';
import { stampOf } from './stampOf';
import { turnLineOf } from './turnLineOf';
import { VOICE_MEMORY_LIMITS } from './voiceMemoryLimits';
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
            .map(
              (ref) =>
                `${cutText({ text: ref.label, max: VOICE_MEMORY_LIMITS.focusChars })} (${ref.kind})`,
            )
            .join('; ')}`,
        ]),
    ...newestLinesOf({
      lines: context.turns.map((turn, index) =>
        turnLineOf({ turn, isNewest: index === context.turns.length - 1, isForSummary: false }),
      ),
      max: VOICE_MEMORY_LIMITS.turnsChars,
    }),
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
