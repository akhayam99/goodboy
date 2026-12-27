import { toolFilePath } from '../chat/utils/toolFilePath';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

type InputParams = Pick<Params, 'input'>;

const commandOf = ({ input }: InputParams): string | null => {
  const command: unknown =
    typeof input === 'object' && input !== null ? Reflect.get(input, 'command') : null;
  return typeof command === 'string' && command.trim() !== '' ? command.trim() : null;
};

export const requestedCallOf = ({ toolName, input }: Params): string | null =>
  (toolName === 'Bash' ? commandOf({ input }) : null) ?? toolFilePath({ input });
