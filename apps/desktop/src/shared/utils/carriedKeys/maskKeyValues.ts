type Params = {
  readonly text: string;
  readonly keys: ReadonlyArray<string>;
};

const MASK = '[redacted]';

export const maskKeyValues = ({ text, keys }: Params): string =>
  keys.reduce((masked, key) => masked.split(key).join(MASK), text);
