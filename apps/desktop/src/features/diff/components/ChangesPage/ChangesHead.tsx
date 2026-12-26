import type { ReactNode } from 'react';
import type { SessionId } from '@goodboy/types';
import { OpenCommitPanel } from '../CommitPanel/OpenCommitPanel';
import type { SessionDiff } from '../../hooks/useSessionDiff';
import type { FilesFact } from '../../filesFact';
import { BranchCommitsNotice } from './BranchCommitsNotice';
import { ChangeSize } from './ChangeSize';
import { PatchFailureNotice } from './PatchFailureNotice';
import { ScopeNote } from './ScopeNote';

type Props = {
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly isReadOnly: boolean;
  readonly diff: SessionDiff;
  readonly scope: ReactNode | null;
  readonly notice: ReactNode;
  readonly fact: FilesFact;
};

export const ChangesHead = ({
  sessionId,
  worktreePath,
  isReadOnly,
  diff,
  scope,
  notice,
  fact,
}: Props) => (
  <>
    <ChangeSize fact={fact} />
    {scope === null ? null : <div className="flex min-w-0">{scope}</div>}
    {diff.metaError === null ? null : <BranchCommitsNotice error={diff.metaError} />}
    <PatchFailureNotice diff={diff} />
    {notice}
    {isReadOnly ? null : <OpenCommitPanel sessionId={sessionId} worktreePath={worktreePath} />}
    {scope === null ? (
      <ScopeNote view={diff.view} commits={diff.commits} onChange={diff.setView} />
    ) : null}
  </>
);
