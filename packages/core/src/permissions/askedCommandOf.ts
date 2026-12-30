import { askedFieldOf } from './askedFieldOf';
import { commandToolOf } from './commandToolOf';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
  readonly isWindows?: boolean;
};

export const askedCommandOf = ({ toolName, input, isWindows = false }: Params): string | null => {
  const tool = commandToolOf({ toolName, isWindows });
  return tool === null ? null : askedFieldOf({ input, key: tool.field });
};
