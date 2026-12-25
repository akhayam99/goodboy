import { doneTextOf } from './doneTextOf';
import { joinedActsOf } from './joinedActsOf';

type Params = {
  readonly texts: ReadonlyArray<string>;
};

const MOST_NAMED = 2;

export const doneLineOf = ({ texts }: Params): string | null => {
  const past = texts.map((text) => doneTextOf({ text }));
  const named = past.flatMap((text) => (text === null ? [] : [text]));
  const [first] = named;
  if (first === undefined || past[0] === null) {
    return null;
  }
  return texts.length > MOST_NAMED || named.length < texts.length
    ? `${first}${texts.length === 1 ? '' : ` and ${texts.length - 1} more`}`
    : joinedActsOf({ texts: named });
};
