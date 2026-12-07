import { markdownPlainLinesOf } from '../../../../shared/utils/markdownPreview';
import { isCommentNoiseLine } from '../../isCommentNoiseLine';

const MAX_PREVIEW = 2000;

type TextParams = {
  readonly text: string;
};

export const commentPreviewOf = ({ text }: TextParams): string =>
  (
    markdownPlainLinesOf({ text, shouldKeepOpenFence: false }).find(
      (line) => !isCommentNoiseLine({ text: line }),
    ) ?? ''
  ).slice(0, MAX_PREVIEW);
