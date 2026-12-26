import type { ReactNode } from 'react';
import type { SessionDiff } from '../../hooks/useSessionDiff';
import { BranchCommitsNotice } from './BranchCommitsNotice';
import { PatchFailureNotice } from './PatchFailureNotice';
import { ScopeNote } from './ScopeNote';

type Props = {
  readonly diff: SessionDiff;
  readonly scope: ReactNode | null;
  readonly notice: ReactNode;
};

export const ChangesHead = ({ diff, scope, notice }: Props) => (
  <>
    {scope === null ? null : <div className="flex min-w-0">{scope}</div>}
    {diff.metaError === null ? null : <BranchCommitsNotice error={diff.metaError} />}
    <PatchFailureNotice diff={diff} />
    {notice}
    {scope === null ? (
      <ScopeNote view={diff.view} commits={diff.commits} onChange={diff.setView} />
    ) : null}
  </>
);
