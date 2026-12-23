import { useCallback } from 'react';
import { nextUnviewedPath } from '../../lib/fileOrder';
import type { ReviewState } from '../useReviewState';

type Params = {
  readonly review: ReviewState;
  readonly pickFile: (path: string) => void;
};

export const useNextUnviewed = ({ review, pickFile }: Params): (() => void) => {
  const { activePath } = review;
  const { files } = review.tree;
  const { stateOf } = review.viewed;
  return useCallback(() => {
    const target = nextUnviewedPath({ files, from: activePath, stateOf, wrap: true });
    if (target !== null) {
      pickFile(target);
    }
  }, [activePath, files, pickFile, stateOf]);
};
