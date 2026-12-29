import { framedPartsOf } from './framedPartsOf';

type Params = {
  readonly text: string;
};

export const ownWordsOf = ({ text }: Params): string =>
  framedPartsOf({ text })
    .flatMap((part) => (part.kind === 'plain' ? part.text.split('\n') : ['']))
    .filter((line) => !line.trimStart().startsWith('>'))
    .join('\n')
    .trim();
