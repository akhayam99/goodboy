import { askReader } from '../../../shared/platform/askReader';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const isOutsideSandbox = ({ toolName, input }: Params): boolean =>
  askReader().commandToolOf({ toolName }) !== null &&
  typeof input === 'object' &&
  input !== null &&
  Reflect.get(input, 'dangerouslyDisableSandbox') === true;
