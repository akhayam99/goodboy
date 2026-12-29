import { Undo2, X } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, IconButton, Notice } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { formatBytes } from '../../../../../shared/utils/formatBytes';
import { pluralize } from '../../../../../shared/utils/pluralize';
import { NAMES } from '../../../../../shared/utils/names';
import { cleanedPlace } from '../../../../../shared/platform/cleanedPlace';
import { isOffered } from '../../../../../shared/platform/isOffered';
import { cleanedCopyPathOf } from '../../../cleanup/cleanedCopyPathOf';
import { ShowCleanedCopy } from './ShowCleanedCopy';

export const CleanupDoneNotice = () => {
  const done = useAppStore((state) => state.cleanupDone);
  const undo = useAppStore((state) => state.undoCleanup);
  const dismiss = useAppStore((state) => state.dismissCleanupDone);
  const isCleaning = useAppStore((state) => Object.keys(state.cleanupRunning).length > 0);
  if (done === null) {
    return null;
  }
  const hasUndone = done.restoredCount !== null;
  const bytes = done.entries.reduce((sum, entry) => sum + entry.bytes, 0);
  const title = hasUndone
    ? done.restoredCount === 0
      ? 'Nothing was put back.'
      : `Put ${pluralize(done.restoredCount ?? 0, 'item')} back.`
    : `Cleaned ${pluralize(done.entries.length, 'item')}, ${formatBytes({ bytes })} back. Everything went to ${cleanedPlace({ at: 'middle' })}.`;
  const copyPath = isOffered({ thing: 'trash' })
    ? null
    : cleanedCopyPathOf({ entries: done.entries });
  const body =
    done.undoFailures.length === 0
      ? undefined
      : done.undoFailures.map((failure) => `${failure.label}: ${failure.message}.`).join(' ');
  return (
    <Notice
      tone={done.undoFailures.length === 0 ? 'success' : 'warning'}
      placement="inline"
      role="status"
      title={title}
      body={body}
      actions={
        <>
          {done.entries.length > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={isCleaning}
              isBusy={done.isUndoing}
              busyLabel="Undoing"
              onClick={() => void undo()}
            >
              <Undo2 size={ICON_SIZE.row} aria-hidden />
              {hasUndone ? NAMES.retry : 'Undo'}
            </Button>
          ) : null}
          {copyPath === null ? null : <ShowCleanedCopy path={copyPath} />}
          <IconButton
            icon={X}
            iconSize={ICON_SIZE.row}
            label={NAMES.dismissNotice}
            variant="ghost"
            onClick={dismiss}
          />
        </>
      }
    />
  );
};
