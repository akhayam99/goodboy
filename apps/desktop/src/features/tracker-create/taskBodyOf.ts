import { taskEndingOf } from './taskEndingOf';

type Params = {
  readonly text: string;
  readonly permalink: string;
  readonly isSigned: boolean;
};

export const taskBodyOf = ({ text, permalink, isSigned }: Params): string =>
  [text.trimEnd(), ...taskEndingOf({ text, permalink, isSigned })]
    .filter((part) => part !== '')
    .join('\n\n');
