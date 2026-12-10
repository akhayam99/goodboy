import { useEffect } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { cn, FLOATING_SURFACE } from '@goodboy/ui';
import { useAppStore } from '../../../../store';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const NOTICE_MS = 6000;

export const StageNotice = ({ workspaceId }: Props) => {
  const notice = useAppStore((state) => state.shellStageNotice[workspaceId] ?? null);
  const clear = useAppStore((state) => state.clearShellStageNotice);
  useEffect(() => {
    if (notice === null) {
      return;
    }
    const timer = window.setTimeout(() => clear({ workspaceId }), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice, clear, workspaceId]);
  if (notice === null) {
    return null;
  }
  return (
    <p
      data-stage-notice=""
      role="status"
      className={cn(
        FLOATING_SURFACE,
        'pointer-events-none absolute inset-x-0 top-2 z-10 mx-auto w-fit max-w-[80%] px-3 py-1 text-center text-meta text-foreground',
      )}
    >
      {notice}
    </p>
  );
};
