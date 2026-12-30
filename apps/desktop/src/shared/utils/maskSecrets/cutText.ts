type Params = {
  readonly text: string;
  readonly max: number;
};

export const cutText = ({ text, max }: Params): string => {
  if (text.length <= max) {
    return text;
  }
  const head = text.slice(0, max);
  const space = Math.max(head.lastIndexOf(' '), head.lastIndexOf('\n'));
  return (space > max / 2 ? head.slice(0, space) : head).trimEnd();
};
