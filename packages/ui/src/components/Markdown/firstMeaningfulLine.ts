type Params = {
  readonly text: string;
};

export const firstMeaningfulLine = ({ text }: Params): string => {
  const line = text.split('\n').find((candidate) => candidate.trim().length > 0);
  return line === undefined ? '' : line.trim();
};
