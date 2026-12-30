import type { VoiceToolCall } from '@goodboy/core/voice';

type Params = {
  readonly call: Pick<VoiceToolCall, 'tool' | 'args'>;
};

export const lookMeaningOf = ({ call: { tool, args } }: Params): string => {
  const given = Object.entries(args)
    .map(([name, value]) => [name, typeof value === 'string' ? value.trim().toLowerCase() : value])
    .sort(([left], [right]) => (String(left) < String(right) ? -1 : 1));
  return JSON.stringify([tool, given]);
};
