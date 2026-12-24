type Params = {
  readonly text: string;
  readonly quoted: string | null | undefined;
};

export const unquotedOf = ({ text, quoted }: Params): string =>
  quoted === null || quoted === undefined || quoted === ''
    ? text
    : text.split(`"${quoted}"`).join('a question');
