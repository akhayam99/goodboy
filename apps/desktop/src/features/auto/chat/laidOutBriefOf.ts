import { briefStepsOf } from './briefStepsOf';

type Params = {
  readonly text: string;
};

const LABEL_AFTER_SENTENCE = /([.!?]) ([A-Z][a-z]{1,20}(?: [a-z]{1,20})?:) /g;

const withOwnLines = ({ text }: Params): string => {
  const { starts } = briefStepsOf({ text });
  const edges = [0, ...starts.filter((start) => start > 0)];
  return edges
    .map((edge, index) => text.slice(edge, edges[index + 1]).trim())
    .join('\n')
    .replace(LABEL_AFTER_SENTENCE, '$1\n\n$2 ');
};

export const laidOutBriefOf = ({ text }: Params): string => {
  const lines = text.includes('\n') ? text : withOwnLines({ text });
  return lines
    .split('\n')
    .map((line) => (line.trim() === '' ? '' : `${line.trimEnd()}  `))
    .join('\n')
    .trim();
};
