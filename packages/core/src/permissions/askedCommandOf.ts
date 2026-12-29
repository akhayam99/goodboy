import { commandToolOf } from './commandToolOf';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
  readonly isWindows?: boolean;
};

export const askedCommandOf = ({ toolName, input, isWindows = false }: Params): string | null => {
  const tool = commandToolOf({ toolName, isWindows });
  if (tool === null || typeof input !== 'object' || input === null) {
    return null;
  }
  const value: unknown = Reflect.get(input, tool.field);
  return typeof value === 'string' ? value : null;
};
