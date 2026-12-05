import type { ProviderId } from '@goodboy/types';

export const PROVIDER_LABEL: Record<ProviderId, string> = {
  anthropic: 'Claude',
  cursor: 'Cursor',
  codex: 'Codex',
  gemini: 'Gemini',
  copilot: 'Copilot',
  opencode: 'OpenCode',
  openrouter: 'OpenRouter',
  moonshot: 'Moonshot',
  custom: 'OpenAI compatible',
  acp: 'Agent Client Protocol',
};
