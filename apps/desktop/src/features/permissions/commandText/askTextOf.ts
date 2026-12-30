import { askReader } from '../../../shared/platform/askReader';
import { formatRequestInput } from '../formatRequestInput';
import { hasUnknownCommandField } from './hasUnknownCommandField';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const askTextOf = ({ toolName, input }: Params): string | null =>
  (hasUnknownCommandField({ input }) ? null : askReader().askedCommandOf({ toolName, input })) ??
  formatRequestInput({ input });
