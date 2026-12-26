type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

export const isOutsideSandbox = ({ toolName, input }: Params): boolean =>
  toolName === 'Bash' &&
  typeof input === 'object' &&
  input !== null &&
  Reflect.get(input, 'dangerouslyDisableSandbox') === true;
