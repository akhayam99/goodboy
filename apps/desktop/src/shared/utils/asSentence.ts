type Params = {
  readonly text: string;
};

const SENTENCE_ENDS = ['.', '!', '?', '…'];

export const asSentence = ({ text }: Params): string => {
  const said = text.trim();
  return SENTENCE_ENDS.some((end) => said.endsWith(end)) ? said : `${said}.`;
};
