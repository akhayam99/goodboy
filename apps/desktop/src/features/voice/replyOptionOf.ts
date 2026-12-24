import { ordinalOf } from '../commands/resolve/ordinalOf';
import { wordsOf } from '../commands/resolve/wordsOf';

type Params = {
  readonly text: string;
  readonly options: ReadonlyArray<string>;
};

type TextParams = {
  readonly text: string;
};

const replyKeyOf = ({ text }: TextParams): string => wordsOf({ text }).join(' ');

export const replyOptionOf = ({ text, options }: Params): number | null => {
  const said = replyKeyOf({ text });
  if (said === '') {
    return null;
  }
  const same = options.flatMap((option, index) =>
    replyKeyOf({ text: option }) === said ? [index] : [],
  );
  if (same.length === 1) {
    return same[0] ?? null;
  }
  const ordinal = ordinalOf({ spoken: text });
  return ordinal !== null && options[ordinal - 1] !== undefined ? ordinal - 1 : null;
};
