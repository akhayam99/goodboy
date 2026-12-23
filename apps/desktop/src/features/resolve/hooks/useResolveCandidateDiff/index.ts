import { useCallback, useEffect, useState } from 'react';
import { parseUnifiedDiff } from '@goodboy/core/github';
import type { FileDiff, ResolveCandidate } from '@goodboy/types';
import { orderLikeTree } from '../../../diff/lib/changeTree';
import { worktreeDiffRange } from '../../../worktree/worktree';
import type { ResolveQueueRow } from '../../buildResolveQueueRows';
import { isOffTargetFix } from '../../isOffTargetFix';
import { candidateHeadSha } from '../../selectResolveCandidate';
import { threadLocationOf } from '../../threadLocationOf';

type Params = {
  readonly candidate: ResolveCandidate | null;
  readonly row?: ResolveQueueRow;
};

export type ResolveCandidateDiff = {
  readonly files: ReadonlyArray<FileDiff>;
  readonly isLoading: boolean;
  readonly isUnreadable: boolean;
  readonly retry: () => void;
  readonly isOffTarget: boolean;
};

const NO_FILES: ReadonlyArray<FileDiff> = [];

export const useResolveCandidateDiff = ({ candidate, row }: Params): ResolveCandidateDiff => {
  const [files, setFiles] = useState<ReadonlyArray<FileDiff>>(NO_FILES);
  const [isLoading, setIsLoading] = useState(false);
  const [isUnreadable, setIsUnreadable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const worktreePath = candidate?.worktreePath ?? null;
  const baseSha = candidate?.baseSha ?? null;
  const headSha = candidate === null ? null : candidateHeadSha({ candidate });

  useEffect(() => {
    if (worktreePath === null || baseSha === null || headSha === null) {
      setFiles(NO_FILES);
      setIsLoading(false);
      setIsUnreadable(false);
      return;
    }
    let isCancelled = false;
    setIsLoading(true);
    setIsUnreadable(false);
    worktreeDiffRange({ worktreePath, base: baseSha, head: headSha })
      .then((raw) => {
        if (isCancelled) {
          return;
        }
        setFiles(orderLikeTree({ files: parseUnifiedDiff(raw) }));
        setIsLoading(false);
      })
      .catch((caught: unknown) => {
        if (isCancelled) {
          return;
        }
        console.warn('[resolve] the change of a fix could not be read', caught);
        setFiles(NO_FILES);
        setIsUnreadable(true);
        setIsLoading(false);
      });
    return () => {
      isCancelled = true;
    };
  }, [attempt, baseSha, headSha, worktreePath]);

  const location = row === undefined ? null : threadLocationOf({ row });
  const isOffTarget = isOffTargetFix({
    files,
    path: location?.path ?? null,
    line: location?.line ?? null,
  });
  return { files, isLoading, isUnreadable, retry, isOffTarget };
};
