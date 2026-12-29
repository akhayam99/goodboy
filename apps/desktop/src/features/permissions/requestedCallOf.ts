import { askedCommandOf } from '@goodboy/core/permissions';
import { toolFilePath } from '../chat/utils/toolFilePath';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const requestedCallOf = ({ toolName, input }: Params): string | null => {
  const command = askedCommandOf({ toolName, input })?.trim() ?? '';
  return command === '' ? toolFilePath({ input }) : command;
};
