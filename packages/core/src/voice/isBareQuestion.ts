type Params = {
  readonly text: string;
};

export const isBareQuestion = ({ text }: Params): boolean => {
  const trimmed = text.trim();
  return /[?？]$/.test(trimmed) && !/[.!?？]\s/.test(trimmed);
};
