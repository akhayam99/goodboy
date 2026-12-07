import type { ProviderId, ProviderLifecycleCommands, ProviderPlatform } from '@goodboy/types';

const OPENCODE_DOCS = 'https://opencode.ai/docs';

const OPENCODE_COMMANDS: ProviderLifecycleCommands = {
  install: {
    darwin: 'npm install -g opencode-ai',
    linux: 'npm install -g opencode-ai',
    win32: 'npm install -g opencode-ai',
  },
  update: {
    darwin: 'npm install -g opencode-ai@latest',
    linux: 'npm install -g opencode-ai@latest',
    win32: 'npm install -g opencode-ai@latest',
  },
  login: 'opencode auth login',
  logout: 'opencode auth logout',
  docsUrl: OPENCODE_DOCS,
};

export const PROVIDER_LIFECYCLE_COMMANDS: Partial<Record<ProviderId, ProviderLifecycleCommands>> = {
  anthropic: {
    install: {
      darwin: 'npm install -g @anthropic-ai/claude-code',
      linux: 'npm install -g @anthropic-ai/claude-code',
      win32: 'npm install -g @anthropic-ai/claude-code',
    },
    update: {
      darwin: 'claude update',
      linux: 'claude update',
      win32: 'claude update',
    },
    login: 'claude auth login --claudeai',
    logout: 'claude auth logout',
    docsUrl: 'https://code.claude.com/docs/en/setup',
  },
  cursor: {
    install: {
      darwin: 'curl https://cursor.com/install -fsS | bash',
      linux: 'curl https://cursor.com/install -fsS | bash',
      win32: "irm 'https://cursor.com/install?win32=true' | iex",
    },
    login: { darwin: 'cursor-agent login', linux: 'cursor-agent login', win32: null },
    logout: { darwin: 'cursor-agent logout', linux: 'cursor-agent logout', win32: null },
    docsUrl: 'https://cursor.com/docs/cli/installation',
  },
  codex: {
    install: {
      darwin: 'npm install -g @openai/codex',
      linux: 'npm install -g @openai/codex',
      win32: 'npm install -g @openai/codex',
    },
    update: {
      darwin: 'npm install -g @openai/codex@latest',
      linux: 'npm install -g @openai/codex@latest',
      win32: 'npm install -g @openai/codex@latest',
    },
    login: 'codex login',
    logout: 'codex logout',
    docsUrl: 'https://github.com/openai/codex#installation',
  },
  gemini: {
    install: {
      darwin: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
      linux: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
      win32: null,
    },
    logout: {
      darwin: 'rm -rf ~/.gemini/antigravity-cli && echo "antigravity credentials removed"',
      linux: 'rm -rf ~/.gemini/antigravity-cli && echo "antigravity credentials removed"',
      win32: null,
    },
    docsUrl: 'https://antigravity.google/cli',
  },
  copilot: {
    install: {
      darwin: 'npm install -g @github/copilot',
      linux: 'npm install -g @github/copilot',
      win32: 'npm install -g @github/copilot',
    },
    update: {
      darwin: 'npm install -g @github/copilot@latest',
      linux: 'npm install -g @github/copilot@latest',
      win32: 'npm install -g @github/copilot@latest',
    },
    login: 'copilot login',
    docsUrl: 'https://docs.github.com/copilot/how-tos/copilot-cli',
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
