type Params = {
  readonly text: string;
};

const MARKS = /\p{M}/gu;

export const foldText = ({ text }: Params): string =>
  text.normalize('NFD').replace(MARKS, '').toLowerCase();
