import { markdownPlainLinesOf } from '../../shared/utils/markdownPreview';
import { isCommentNoiseLine } from './isCommentNoiseLine';

const FENCE_LINE = /^ {0,3}(`{3,}|~{3,})/;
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
  let openFence: string | null = null;
  const kept = text.split('\n').filter((line) => {
    const fence = FENCE_LINE.exec(line);
    if (fence !== null && openFence === null) {
      openFence = fence[1] ?? null;
      return true;
    }
    if (
      fence !== null &&
      openFence !== null &&
      (fence[1] ?? '').startsWith(openFence) &&
      line.trim() === (fence[1] ?? '')
    ) {
      openFence = null;
      return true;
    }
    return openFence !== null || !isNoiseRawLine({ line });
  });
  return kept.join('\n').replace(BLANK_RUN, '\n\n').trim();
};
