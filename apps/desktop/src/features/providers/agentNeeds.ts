import type { ProviderId } from '@goodboy/types';

export const AGENT_PRODUCT: Readonly<Record<ProviderId, string>> = {
  anthropic: 'Claude Code',
  codex: 'Codex',
  cursor: 'Cursor Agent',
  gemini: 'Antigravity',
  copilot: 'Copilot',
  opencode: 'OpenCode',
  openrouter: 'OpenCode',
  moonshot: 'OpenCode',
  custom: 'OpenCode',
  acp: 'Your agent',
};

export const AGENT_NEED: Readonly<Partial<Record<ProviderId, string>>> = {
  anthropic: 'A Claude plan that you pay for',
  codex: 'A ChatGPT plan with Codex',
  copilot: 'A GitHub account with Copilot',
  cursor: 'A Cursor account',
  gemini: 'A Google account',
  opencode: 'An OpenCode account. It comes with free models',
};
