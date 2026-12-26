type Params = {
  readonly text: string;
};

export const firstSentence = ({ text }: Params) => {
  const end = text.indexOf('. ');
  return end === -1 ? text : text.slice(0, end + 1);
};
