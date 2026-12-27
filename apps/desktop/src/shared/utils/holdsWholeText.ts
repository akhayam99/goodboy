type Params = {
  readonly text: string;
  readonly part: string;
};

type TextParams = Pick<Params, 'text'>;

const textBlocksOf = ({ text }: TextParams): ReadonlyArray<string> =>
  text
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .split('\n\n')
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== '');

export const holdsWholeText = ({ text, part }: Params): boolean => {
  const whole = textBlocksOf({ text });
  const wanted = textBlocksOf({ text: part });
  return (
    wanted.length === 0 ||
    whole.some((_, start) => wanted.every((paragraph, index) => whole[start + index] === paragraph))
  );
};
