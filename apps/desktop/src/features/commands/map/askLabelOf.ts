import type { OpenPermissionAsk } from '../../permissions/openPermissionAsksOf';
import { askInputText } from './askInputText';

type Params = {
  readonly ask: OpenPermissionAsk;
};

export const askLabelOf = ({ ask }: Params): string => {
  const input = askInputText({ input: ask.input });
  return input === null ? ask.toolName : `${ask.toolName} \`${input}\``;
};
