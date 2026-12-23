import { Lock } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { DiffThread } from './types';

type Props = {
  readonly thread: DiffThread;
};

export const ThreadMetaLine = ({ thread }: Props) => {
  const lockReason = thread.lockReason ?? null;
  const meta = thread.meta ?? null;
  if (lockReason === null && meta === null) {
    return null;
  }
  return (
    <div className="flex min-w-0 items-center gap-1 text-meta text-faint-foreground">
      {lockReason === null ? null : (
        <>
          <Lock size={ICON_SIZE.row} aria-hidden className="shrink-0" />
          <span className="shrink-0">{lockReason}</span>
        </>
      )}
      {lockReason !== null && meta !== null ? <span aria-hidden>·</span> : null}
      {meta === null ? null : <span className="min-w-0 truncate">{meta}</span>}
    </div>
  );
};
