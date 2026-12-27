import type { DiffCommentAnchor } from '@goodboy/types';

type Params = {
  readonly anchor: DiffCommentAnchor;
};

export const rangeLabelOf = ({ anchor }: Params): string =>
  anchor.endLineNumber !== undefined && anchor.endLineNumber !== anchor.lineNumber
    ? `lines ${anchor.lineNumber} to ${anchor.endLineNumber}`
    : `line ${anchor.lineNumber}`;
