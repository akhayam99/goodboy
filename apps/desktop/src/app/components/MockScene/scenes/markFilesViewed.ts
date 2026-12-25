import type { MountId, SessionId } from '@goodboy/types';
import { fileContentsOf } from '../../../../features/diff/lib/fileContentsOf';
import { reviewedKeyOf, saveReviewedContents } from '../../../../features/diff/lib/reviewedFiles';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly patch: string;
  readonly paths: ReadonlyArray<string>;
};

export const markFilesViewed = ({ sessionId, mountId, patch, paths }: Params): void => {
  const contentOf = fileContentsOf({ patch });
  saveReviewedContents({
    key: reviewedKeyOf({ sessionId, view: { kind: 'branch' }, mountId }),
    current: {},
    contents: new Map(paths.map((path) => [path, contentOf({ path })] as const)),
  });
};
