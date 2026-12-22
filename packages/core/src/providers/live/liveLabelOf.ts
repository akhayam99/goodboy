type Params = {
  readonly id: string;
};

type WordParams = {
  readonly word: string;
};

const capitalized = ({ word }: WordParams): string =>
  `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`;

export const liveLabelOf = ({ id }: Params): string =>
  id
    .split(/[-_]/)
    .filter((word) => word !== '')
    .map((word) => capitalized({ word }))
    .join(' ');
