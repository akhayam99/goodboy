import { linesNotIn } from './linesNotIn';

type Params = {
  readonly guidance: string;
  readonly workingRules: string | null;
};

export const joinInstructions = ({ guidance, workingRules }: Params): string => {
  const first = guidance.trim();
  const second = linesNotIn({ text: workingRules ?? '', held: first });
  if (first === '' || second === '') {
    return `${first}${second}`;
  }
  return `${first}\n\n${second}`;
};
