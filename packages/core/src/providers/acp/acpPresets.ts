export type AcpPreset = {
  readonly key: string;
  readonly name: string;
  readonly command: string;
  readonly argsText: string;
  readonly installCommand: string;
  readonly signInStep: string;
};

export const ACP_PRESETS: ReadonlyArray<AcpPreset> = [
  {
    key: 'grok-build',
    name: 'Grok Build',
    command: 'grok',
    argsText: 'agent stdio',
    installCommand: 'curl -fsSL https://x.ai/cli/unified/install.sh | bash',
    signInStep: 'grok login in a terminal',
  },
  {
    key: 'droid',
    name: 'Droid',
    command: 'droid',
    argsText: 'exec --output-format acp',
    installCommand: 'curl -fsSL https://app.factory.ai/cli | sh',
    signInStep: 'droid in a terminal and type /login',
  },
  {
    key: 'kimi-code',
    name: 'Kimi Code',
    command: 'kimi',
    argsText: 'acp',
    installCommand: 'npm install -g @moonshot-ai/kimi-code',
    signInStep: 'kimi login in a terminal',
  },
];
