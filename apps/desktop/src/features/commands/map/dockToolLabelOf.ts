type Params = {
  readonly tool: string;
};

const LABELS: Readonly<Record<string, string>> = {
  terminal: 'terminal',
  browser: 'browser',
  monitoring: 'monitoring',
  ask: 'Ask',
};

export const dockToolLabelOf = ({ tool }: Params): string => LABELS[tool] ?? 'side';
