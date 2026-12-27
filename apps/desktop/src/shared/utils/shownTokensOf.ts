type Params = {
  readonly text: string;
};

const CHARS_PER_SHOWN_TOKEN = 2.2;

export const shownTokensOf = ({ text }: Params): number =>
  Math.ceil(text.length / CHARS_PER_SHOWN_TOKEN);
