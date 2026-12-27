import type { VoiceToolResult } from '@goodboy/core/voice';

export const NOT_PLANNED: VoiceToolResult = {
  tool: 'plan',
  argsLine: '',
  text: 'Not planned: the sentence did not ask for it.',
  isUntrusted: false,
};
