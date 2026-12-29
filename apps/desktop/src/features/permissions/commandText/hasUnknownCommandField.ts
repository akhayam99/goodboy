const KNOWN: ReadonlySet<string> = new Set([
  'command',
  'description',
  'timeout',
  'run_in_background',
  'dangerouslyDisableSandbox',
]);

type Params = {
  readonly input: unknown;
};

export const hasUnknownCommandField = ({ input }: Params): boolean =>
  typeof input === 'object' && input !== null && Object.keys(input).some((key) => !KNOWN.has(key));
