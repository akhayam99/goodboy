import { commandToolOf } from '@goodboy/core/permissions';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const isOutsideSandbox = ({ toolName, input }: Params): boolean =>
  commandToolOf({ toolName }) !== null &&
  typeof input === 'object' &&
  input !== null &&
  Reflect.get(input, 'dangerouslyDisableSandbox') === true;
