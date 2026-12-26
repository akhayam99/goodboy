import type { CSSProperties } from 'react';

type Params = {
  readonly keys: ReadonlyArray<string>;
};

type LinkedKeyStyle = CSSProperties & {
  readonly '--linked-key': string;
};

const LONGEST = 16;

export const linkedKeyStyleOf = ({ keys }: Params): LinkedKeyStyle => {
  const longest = Math.max(0, ...keys.map((key) => key.length));
  return { '--linked-key': `${Math.min(longest, LONGEST)}ch` };
};
