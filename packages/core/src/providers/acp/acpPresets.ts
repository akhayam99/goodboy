export type AcpPreset = {
  readonly key: string;
  readonly name: string;
  readonly command: string;
  readonly argsText: string;
  readonly installCommand: string;
  readonly signInCommand: string;
};

export const ACP_PRESETS: ReadonlyArray<AcpPreset> = [
  {
    key: 'grok-build',
    name: 'Grok Build',
    command: 'grok',
    argsText: 'agent stdio',
    installCommand: 'curl -fsSL https://x.ai/cli/unified/install.sh | bash',
    signInCommand: 'grok login',
  },
];
