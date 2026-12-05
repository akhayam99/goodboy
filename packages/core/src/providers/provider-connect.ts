import type { ProviderConnectCapability, ProviderId } from '@goodboy/types';

export const PROVIDER_CONNECT_CAPABILITIES = {
  anthropic: {
    tier: 'one-click',
    browserOwner: 'cli',
    reauthSignsOut: false,
    loginEnv: {},
    manualReason: null,
  },
  cursor: {
    tier: 'one-click',
    browserOwner: 'goodboy',
    reauthSignsOut: false,
    loginEnv: { NO_OPEN_BROWSER: '1' },
    manualReason: null,
  },
  codex: {
    tier: 'one-click',
    browserOwner: 'cli',
    reauthSignsOut: true,
    loginEnv: {},
    manualReason: null,
  },
  gemini: {
    tier: 'manual',
    browserOwner: 'none',
    reauthSignsOut: false,
    loginEnv: {},
    manualReason:
      'Antigravity has no login command: `agy` ships no auth subcommand at all. Sign in from the Antigravity app, or set GEMINI_API_KEY as a credential.',
  },
  copilot: {
    tier: 'one-click',
    browserOwner: 'cli',
    reauthSignsOut: false,
    loginEnv: {},
    manualReason: null,
  },
  opencode: {
    tier: 'assisted',
    browserOwner: 'goodboy',
    reauthSignsOut: false,
    loginEnv: {},
    manualReason: null,
  },
  openrouter: {
    tier: 'assisted',
    browserOwner: 'goodboy',
    reauthSignsOut: false,
    loginEnv: {},
    manualReason: null,
  },
  moonshot: {
    tier: 'assisted',
    browserOwner: 'goodboy',
    reauthSignsOut: false,
    loginEnv: {},
    manualReason: null,
  },
  custom: {
    tier: 'manual',
    browserOwner: 'none',
    reauthSignsOut: false,
    loginEnv: {},
    manualReason:
      'A provider you add has no sign in. Give it a base URL and a key in Settings, Providers.',
  },
  acp: {
    tier: 'manual',
    browserOwner: 'none',
    reauthSignsOut: false,
    loginEnv: {},
    manualReason: 'An agent you add signs in with its own command. Add it in Settings, Providers.',
  },
} satisfies Readonly<Record<ProviderId, ProviderConnectCapability>>;
