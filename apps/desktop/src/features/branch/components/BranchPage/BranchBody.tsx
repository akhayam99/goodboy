import type { ComponentProps, ReactNode } from 'react';
import { pushFailureOf } from '../../../actions/kinds/pushFailureOf';
import { missingPushRightOf } from '../../../connect/missingPushRightOf';
import { PushFixScope } from '../../../history/pushFix/PushFixScope';
import { BranchBodyTop } from './BranchBodyTop';

type Props = ComponentProps<typeof BranchBodyTop> & {
  readonly children: ReactNode;
};

export const BranchBody = ({ children, ...top }: Props) => {
  const { session, mountId, worktreePath, controls, push } = top;
  const { phase, fixTarget } = push;
  const failure = pushFailureOf({ error: controls.diffControls.failure?.error });
  return (
    <PushFixScope
      sessionId={session.id}
      mountId={mountId}
      worktreePath={worktreePath}
      hasHeaderFailure={
        failure !== null &&
        failure.mountId === mountId &&
        missingPushRightOf({ message: failure.message }) === null
      }
      hasReviewFailure={
        phase.kind === 'result' &&
        phase.result.failure !== undefined &&
        fixTarget?.mountId === mountId
      }
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <BranchBodyTop {...top} />
        {children}
      </div>
    </PushFixScope>
  );
};
