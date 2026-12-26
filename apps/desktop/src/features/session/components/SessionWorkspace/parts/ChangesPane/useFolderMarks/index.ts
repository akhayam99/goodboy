import { useCallback, useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import type { ChangeFile } from '../../../../../../file-versions/changeTurnsOf';
import {
  readReviewedMap,
  reviewedKeyOf,
  saveReviewedContents,
  viewedStateOf,
} from '../../../../../../diff/lib/reviewedFiles';

type Params = {
  readonly sessionId: SessionId;
};

type FileParams = {
  readonly file: ChangeFile;
};

type FolderMarks = {
  readonly isViewed: (params: FileParams) => boolean;
  readonly toggle: (params: FileParams) => void;
};

const folderVersionOf = ({ file }: FileParams): string =>
  `${file.runId}:${file.restoreRunId ?? ''}`;

export const useFolderMarks = ({ sessionId }: Params): FolderMarks => {
  const key = reviewedKeyOf({
    sessionId,
    view: { kind: 'working', scope: 'all' },
    mountId: null,
  });
  const [saved, setSaved] = useState(() => readReviewedMap({ key }));
  const isViewed = useCallback(
    ({ file }: FileParams): boolean =>
      viewedStateOf({ path: file.key, map: saved, content: folderVersionOf({ file }) }) ===
      'viewed',
    [saved],
  );
  const toggle = useCallback(
    ({ file }: FileParams): void => {
      const content = isViewed({ file }) ? null : folderVersionOf({ file });
      setSaved((current) =>
        saveReviewedContents({ key, current, contents: new Map([[file.key, content]]) }),
      );
    },
    [isViewed, key],
  );
  return useMemo(() => ({ isViewed, toggle }), [isViewed, toggle]);
};
