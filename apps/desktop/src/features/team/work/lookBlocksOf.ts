import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { LookResult } from './threadLookTypes';

type Params = { readonly results: ReadonlyArray<LookResult> };

type ResultParams = { readonly result: LookResult };

const MAX_ALL = 12_000;
const GAP = '\n\n';
const LEFT_OUT = 'left out here for lack of room';

const leadOf = ({ result: { source, sources } }: ResultParams): string =>
  sources.every(({ read }) => read === 'none')
    ? `The app couldn't read ${source}`
    : `The app read ${source}`;

const lookBlockOf = ({ result }: ResultParams): string => {
  const { source, text, note } = result;
  return [
    `${leadOf({ result })}.${note === null ? '' : ` ${note}`}`,
    ...(text === '' ? [] : [untrustedBlock({ source, text })]),
  ].join('\n');
};

export const lookBlocksOf = ({ results }: Params): ReadonlyArray<string> => {
  let left = MAX_ALL;
  return [...results]
    .reverse()
    .map((result) => {
      const block = lookBlockOf({ result });
      left -= block.length + GAP.length;
      return left < 0 ? `${leadOf({ result })}, ${LEFT_OUT}.` : block;
    })
    .reverse();
};
