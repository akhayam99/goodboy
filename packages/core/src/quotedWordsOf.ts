import { framedPartsOf } from './framedPartsOf';

type Params = {
  readonly text: string;
};

export const quotedWordsOf = ({ text }: Params): string =>
  framedPartsOf({ text })
    .map((part) =>
      part.kind === 'plain'
        ? part.text
        : part.text
            .split('\n')
            .map((line) => (line.trim() === '' ? '>' : `> ${line}`))
            .join('\n'),
    )
    .join('\n');
