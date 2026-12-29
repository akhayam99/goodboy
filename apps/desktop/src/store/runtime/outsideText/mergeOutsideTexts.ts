import type { OutsideText } from './types';

type Params = {
  readonly texts: ReadonlyArray<OutsideText>;
};

export const mergeOutsideTexts = ({ texts }: Params): ReadonlyArray<OutsideText> =>
  texts.filter(
    ({ text }, index) =>
      text.trim() !== '' && texts.findIndex((candidate) => candidate.text === text) === index,
  );
