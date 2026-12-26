import { formatRequestInput } from '../formatRequestInput';
import { askedCommandOf } from './askedCommandOf';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const askTextOf = ({ toolName, input }: Params): string | null =>
  (toolName === 'Bash' ? askedCommandOf({ input }) : null) ?? formatRequestInput({ input });
