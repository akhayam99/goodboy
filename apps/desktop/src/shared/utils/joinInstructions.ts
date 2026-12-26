type Params = {
  readonly guidance: string;
  readonly workingRules: string | null;
};

export const joinInstructions = ({ guidance, workingRules }: Params): string => {
  const first = guidance.trim();
  const second = workingRules?.trim() ?? '';
  if (second === '' || first.includes(second)) {
    return first;
  }
  return first === '' ? second : `${first}\n\n${second}`;
};
