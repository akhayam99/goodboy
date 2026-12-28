import { useMemo, type ReactNode } from 'react';
import type { MountId, SessionId } from '@goodboy/types';
import { PushFixPageContext } from '../../../shared/hooks/useIsPushFixShown/pushFixPageContext';
import { usePushFix } from '../../../shared/hooks/usePushFix';
import { pushFixPlaceOf } from '../../../store/slices/history/pushFix/pushFixPlaceOf';
import { useRebaseJob } from '../useRebaseJob';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly worktreePath: string | null;
  readonly hasHeaderFailure: boolean;
  readonly hasReviewFailure: boolean;
  readonly children: ReactNode;
};

export const PushFixScope = ({
  sessionId,
  mountId,
  worktreePath,
  hasHeaderFailure,
  hasReviewFailure,
  children,
}: Props) => {
  const fix = usePushFix({ sessionId, mountId });
  const job = useRebaseJob({ sessionId, worktreePath, isDetailed: false });
  const place = pushFixPlaceOf({
    fix,
    rebaseFixerId: job?.fixerId ?? null,
    hasHeaderFailure,
    hasReviewFailure,
  });
  const page = useMemo(() => ({ place, mountId }), [place, mountId]);
  return <PushFixPageContext.Provider value={page}>{children}</PushFixPageContext.Provider>;
};
