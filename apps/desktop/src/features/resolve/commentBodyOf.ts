import { markdownPlainLinesOf } from '../../shared/utils/markdownPreview';
import { isCommentNoiseLine } from './isCommentNoiseLine';

const FENCE_LINE = /^ {0,3}(?:`{3,}|~{3,})/;
const BLANK_RUN = /\n{3,}/g;

type TextParams = {
  readonly text: string;
};

type LineParams = {
  readonly line: string;
};

const isNoiseRawLine = ({ line }: LineParams): boolean => {
  const plain = markdownPlainLinesOf({ text: line, shouldKeepOpenFence: false })[0] ?? '';
  return plain !== '' && isCommentNoiseLine({ text: plain });
};

export const commentBodyOf = ({ text }: TextParams): string => {
  let isInFence = false;
  const kept = text.split('\n').filter((line) => {
    if (FENCE_LINE.test(line)) {
      isInFence = !isInFence;
      return true;
    }
    return isInFence || !isNoiseRawLine({ line });
  });
  return kept.join('\n').replace(BLANK_RUN, '\n\n').trim();
};
