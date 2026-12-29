import { commandToolOf } from './commandToolOf';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const askedCommandOf = ({ toolName, input }: Params): string | null => {
  const tool = commandToolOf({ toolName });
  if (tool === null || typeof input !== 'object' || input === null) {
    return null;
  }
  const value: unknown = Reflect.get(input, tool.field);
  return typeof value === 'string' ? value : null;
};
