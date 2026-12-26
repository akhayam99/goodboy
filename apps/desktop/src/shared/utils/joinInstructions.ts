import { holdsWholeText } from './holdsWholeText';

type Params = {
  readonly guidance: string;
  readonly workingRules: string | null;
};

export const joinInstructions = ({ guidance, workingRules }: Params): string => {
  const first = guidance.trim();
  const second = workingRules?.trim() ?? '';
  if (holdsWholeText({ text: first, part: second })) {
    return first;
  }
  if (holdsWholeText({ text: second, part: first })) {
    return second;
  }
  return `${first}\n\n${second}`;
};
