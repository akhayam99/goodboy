export type AcpPreset = {
  readonly key: string;
  readonly name: string;
  readonly command: string;
  readonly argsText: string;
  readonly installCommand: string | null;
  readonly windowsInstallCommand: string | null;
  readonly signInStep: string | null;
  readonly sourceUrl: string;
  readonly isEveryToolAsked?: boolean;
};

export const ACP_PRESETS: ReadonlyArray<AcpPreset> = [
  {
    key: 'grok-build',
    name: 'Grok Build',
    command: 'grok',
    argsText: 'agent stdio',
    installCommand: 'curl -fsSL https://x.ai/cli/unified/install.sh | bash',
    windowsInstallCommand: 'irm https://x.ai/cli/unified/install.ps1 | iex',
    signInStep: 'grok login in a terminal',
    sourceUrl: 'https://docs.grok.com/build/cli/headless-scripting',
  },
  {
    key: 'droid',
    name: 'Droid',
    command: 'droid',
    argsText: 'exec --output-format acp',
    installCommand: 'curl -fsSL https://app.factory.ai/cli | sh',
    windowsInstallCommand: 'irm https://app.factory.ai/cli/windows | iex',
    signInStep: 'droid in a terminal and type /login',
    sourceUrl: 'https://docs.factory.com/cli/droid-exec/overview',
  },
  {
    key: 'kimi-code',
    name: 'Kimi Code',
    command: 'kimi',
    argsText: 'acp',
    installCommand: 'npm install -g @moonshot-ai/kimi-code',
    windowsInstallCommand: 'irm https://code.kimi.ai/kimi-code/install.ps1 | iex',
    signInStep: 'kimi login in a terminal',
    sourceUrl: 'https://moonshotai.github.io/kimi-code/en/reference/kimi-acp.html',
  },
  {
    key: 'qwen-code',
    name: 'Qwen Code',
    command: 'qwen',
    argsText: '--acp',
    installCommand: 'npm install -g @qwen-code/qwen-code',
    windowsInstallCommand: 'npm install -g @qwen-code/qwen-code',
    signInStep: null,
    sourceUrl: 'https://qwenlm.github.io/qwen-code-docs/en/users/integration-zed/',
  },
  {
    key: 'kiro',
    name: 'Kiro',
    command: 'kiro-cli',
    argsText: 'acp',
    installCommand: null,
    windowsInstallCommand: 'irm https://cli.kiro.dev/install.ps1 | iex',
    signInStep: 'kiro-cli login in a terminal',
    sourceUrl: 'https://kiro.dev/docs/cli/acp/',
  },
  {
    key: 'mistral-vibe',
    name: 'Mistral Vibe',
    command: 'vibe-acp',
    argsText: '',
    installCommand: 'curl -LsSf https://mistral.ai/vibe/install.sh | bash',
    windowsInstallCommand: null,
    signInStep: 'vibe in a terminal and sign in with the browser or an API key',
    sourceUrl: 'https://docs.mistral.ai/vibe/code/use-vibe-in-other-ides',
  },
  {
    key: 'junie',
    name: 'Junie',
    command: 'junie',
    argsText: '--acp true',
    installCommand: 'curl -fsSL https://junie.jetbrains.com/install.sh | bash',
    windowsInstallCommand: 'irm https://junie.jetbrains.com/install.ps1 | iex',
    signInStep: 'junie in a terminal and choose Continue with JetBrains account',
    sourceUrl: 'https://junie.jetbrains.com/docs/junie-cli-acp.html',
  },
  {
    key: 'cline',
    name: 'Cline',
    command: 'cline',
    argsText: '--acp',
    installCommand: 'npm i -g cline',
    windowsInstallCommand: 'npm i -g cline',
    signInStep: 'cline auth in a terminal',
    sourceUrl: 'https://docs.cline.bot/usage/acp',
    isEveryToolAsked: true,
  },
  {
    key: 'goose',
    name: 'Goose',
    command: 'goose',
    argsText: 'acp',
    installCommand:
      'curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | bash',
    windowsInstallCommand: null,
    signInStep: 'goose configure in a terminal',
    sourceUrl: 'https://goose-docs.ai/docs/guides/zed',
    isEveryToolAsked: true,
  },
  {
    key: 'devin',
    name: 'Devin',
    command: 'devin',
    argsText: 'acp',
    installCommand: 'curl -fsSL https://cli.devin.ai/install.sh | bash',
    windowsInstallCommand: 'irm https://static.devin.ai/cli/setup.ps1 | iex',
    signInStep: 'devin auth login in a terminal',
    sourceUrl: 'https://docs.devin.ai/cli/reference/commands',
  },
];
