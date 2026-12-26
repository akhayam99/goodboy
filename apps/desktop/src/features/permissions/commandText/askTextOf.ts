import { formatRequestInput } from '../formatRequestInput';
import { askedCommandOf } from './askedCommandOf';
import { hasUnknownBashField } from './hasUnknownBashField';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const askTextOf = ({ toolName, input }: Params): string | null =>
  (toolName === 'Bash' && !hasUnknownBashField({ input }) ? askedCommandOf({ input }) : null) ??
  formatRequestInput({ input });
