import { lowerFirst } from '../../shared/utils/lowerFirst';

type Params = {
  readonly texts: ReadonlyArray<string>;
};

type TextParams = {
  readonly text: string;
};

const firstWordOf = ({ text }: TextParams): string => text.split(' ')[0] ?? '';

export const joinedActsOf = ({ texts }: Params): string => {
  const [first, ...rest] = texts;
  if (first === undefined) {
    return '';
  }
  const verb = firstWordOf({ text: first });
  const isOneVerb = rest.every(
    (text) => firstWordOf({ text }) === verb && text.length > verb.length,
  );
  const tails = rest.map((text) =>
    isOneVerb ? text.slice(verb.length + 1) : lowerFirst({ text }),
  );
  const last = tails.pop();
  return last === undefined ? first : `${[first, ...tails].join(', ')} and ${last}`;
};
