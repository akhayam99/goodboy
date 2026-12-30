type Params = {
  readonly text: string;
  readonly max: number;
};

export const cutAtWordOf = ({ text, max }: Params): string => {
  if (text.length <= max) {
    return text;
  }
  const head = text.slice(0, max + 1);
  const space = head.lastIndexOf(' ');
  const cut = space > 0 ? head.slice(0, space) : text.slice(0, max);
  return `${cut.trimEnd()}…`;
};
