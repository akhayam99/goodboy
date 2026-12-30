type Params = {
  readonly text: string;
};

const SENTENCE_ENDS = ['. ', '? ', '! '];

export const openingSentenceOf = ({ text }: Params): string => {
  const ends = SENTENCE_ENDS.map((end) => text.indexOf(end)).filter((index) => index >= 0);
  const sentence = ends.length === 0 ? text : text.slice(0, Math.min(...ends));
  const last = sentence.at(-1);
  return last === '.' || last === '?' || last === '!' ? sentence.slice(0, -1) : sentence;
};
