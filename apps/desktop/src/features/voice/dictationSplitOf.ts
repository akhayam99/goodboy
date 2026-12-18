type Params = {
  readonly text: string;
};

type Split = {
  readonly stable: string;
  readonly tail: string;
};

const TAIL_WORDS = 2;

export const dictationSplitOf = ({ text }: Params): Split => {
  const words = text.split(' ').filter((word) => word !== '');
  const cut = Math.max(0, words.length - TAIL_WORDS);
  return { stable: words.slice(0, cut).join(' '), tail: words.slice(cut).join(' ') };
};
