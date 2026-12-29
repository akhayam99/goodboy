import type { ProviderId, ProviderLifecycleCommands, ProviderPlatform } from '@goodboy/types';

const OPENCODE_INSTALL = {
  darwin: 'curl -fsSL https://opencode.ai/install | bash -s -- --version 1.19.6',
  linux: 'curl -fsSL https://opencode.ai/install | bash -s -- --version 1.19.6',
  win32: 'npm install -g opencode-ai@latest',
} as const;

const OPENCODE_COMMANDS: ProviderLifecycleCommands = {
  installSourceUrl: 'https://opencode.ai/v1/docs/',
  install: OPENCODE_INSTALL,
  update: OPENCODE_INSTALL,
  login: 'opencode auth login',
  logout: 'opencode auth logout',
};

const CODEX_INSTALL = {
  darwin: 'curl -fsSL https://chatgpt.com/codex/install.sh | CODEX_NON_INTERACTIVE=1 sh',
  linux: 'curl -fsSL https://chatgpt.com/codex/install.sh | CODEX_NON_INTERACTIVE=1 sh',
  win32: 'npm install -g @openai/codex@latest',
} as const;

const GEMINI_INSTALL = {
  darwin: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
  linux: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
  win32: 'powershell -Command "irm https://antigravity.google/cli/install.ps1 | iex"',
} as const;

export const PROVIDER_LIFECYCLE_COMMANDS: Partial<Record<ProviderId, ProviderLifecycleCommands>> = {
  anthropic: {
    installSourceUrl: 'https://code.claude.com/docs/en/setup',
    install: {
      darwin: 'curl -fsSL https://claude.ai/install.sh | bash',
      linux: 'curl -fsSL https://claude.ai/install.sh | bash',
      win32: 'powershell -Command "irm https://claude.ai/install.ps1 | iex"',
    },
    update: {
      darwin: 'claude update',
      linux: 'claude update',
      win32: 'claude update',
    },
    login: 'claude auth login --claudeai',
    logout: 'claude auth logout',
  },
  cursor: {
    installSourceUrl: 'https://cursor.com/install',
    install: {
      darwin: 'curl https://cursor.com/install -fsS | bash',
      linux: 'curl https://cursor.com/install -fsS | bash',
      win32: "irm 'https://cursor.com/install?win32=true' | iex",
    },
    login: { darwin: 'cursor-agent login', linux: 'cursor-agent login', win32: null },
    logout: { darwin: 'cursor-agent logout', linux: 'cursor-agent logout', win32: null },
  },
  codex: {
    installSourceUrl: 'https://learn.chatgpt.com/docs/codex/cli',
    install: CODEX_INSTALL,
    update: CODEX_INSTALL,
    login: 'codex login',
    logout: 'codex logout',
  },
  gemini: {
    installSourceUrl: 'https://antigravity.google/docs/cli-getting-started',
    install: GEMINI_INSTALL,
    update: { darwin: 'agy update', linux: 'agy update', win32: 'agy update' },
    login: 'agy login',
    logout: 'agy logout',
  },
  copilot: {
    installSourceUrl: 'https://docs.github.com/en/copilot/how-tos/copilot-cli/install-copilot-cli',
    install: {
      darwin: 'curl -fsSL https://gh.io/copilot-install | bash',
      linux: 'curl -fsSL https://gh.io/copilot-install | bash',
      win32: 'winget install GitHub.Copilot',
    },
    update: {
      darwin: 'copilot update',
      linux: 'copilot update',
      win32: 'copilot update',
    },
    login: 'copilot login',
  },
  opencode: OPENCODE_COMMANDS,
  openrouter: OPENCODE_COMMANDS,
  moonshot: OPENCODE_COMMANDS,
  custom: OPENCODE_COMMANDS,
};

type LogoutParams = {
  readonly id: ProviderId;
  readonly platform: ProviderPlatform;
};

export const canLogout = ({ id, platform }: LogoutParams): boolean => {
  const logout = PROVIDER_LIFECYCLE_COMMANDS[id]?.logout;
  if (logout === undefined) {
    return false;
  }
  if (typeof logout === 'string') {
    return true;
  }
  return logout[platform] !== null;
};
