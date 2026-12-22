import { ASSISTANT_NAME } from '../../voice/ASSISTANT_NAME';

type Params = {
  readonly tool: string;
};

const LABELS: Readonly<Record<string, string>> = {
  terminal: 'terminal',
  browser: 'browser',
  monitoring: 'monitoring',
  ask: 'Ask',
  assistant: ASSISTANT_NAME,
};

export const dockToolLabelOf = ({ tool }: Params): string => LABELS[tool] ?? 'side';
