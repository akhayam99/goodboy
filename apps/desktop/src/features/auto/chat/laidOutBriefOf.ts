import { briefStepsOf } from './briefStepsOf';

type Params = {
  readonly text: string;
};

const LABEL_AFTER_SENTENCE = /([.!?]) ([A-Z][a-z]{1,20}(?: [a-z]{1,20})?:) /g;

export const laidOutBriefOf = ({ text }: Params): string => {
  if (text.includes('\n')) {
    return text;
  }
  const edges = [0, ...briefStepsOf({ text }).starts.filter((start) => start > 0)];
  return edges
    .map((edge, index) => text.slice(edge, edges[index + 1]).trim())
    .join('\n')
    .replace(LABEL_AFTER_SENTENCE, '$1\n\n$2 ');
};
