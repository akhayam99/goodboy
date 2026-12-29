import { askReader } from '../../shared/platform/askReader';
import { toolFilePath } from '../chat/utils/toolFilePath';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const requestedCallOf = ({ toolName, input }: Params): string | null => {
  const command = askReader().askedCommandOf({ toolName, input })?.trim() ?? '';
  return command === '' ? toolFilePath({ input }) : command;
};
