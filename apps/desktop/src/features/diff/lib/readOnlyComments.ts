import type { DiffComments } from '../components/DiffView/types';

type Params = {
  readonly comments: DiffComments;
};

export const readOnlyCommentsOf = ({ comments }: Params): DiffComments => ({
  threads: comments.threads,
  submitLabel: comments.submitLabel,
  composerLabel: comments.composerLabel,
  allowFileLevel: false,
  isReadOnly: true,
  onSubmit: comments.onSubmit,
  ...(comments.allPaths !== undefined && { allPaths: comments.allPaths }),
  ...(comments.onOpenInComments !== undefined && {
    onOpenInComments: comments.onOpenInComments,
  }),
  ...(comments.onGoToComment !== undefined && { onGoToComment: comments.onGoToComment }),
  ...(comments.onShowInDiff !== undefined && { onShowInDiff: comments.onShowInDiff }),
});
