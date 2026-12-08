import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { useId, useState } from 'react';
import { ChevronRight } from '@goodboy/ui/icons';
import type { DeletedBranch } from '@goodboy/types';
import { DELETED_BRANCH_KEEP_DAYS } from '@goodboy/types';
import { Band, cn, EmptyLine, ICON_SIZE, FOCUS_RING } from '@goodboy/ui';
import { PlaceSkeleton } from '../../../../shared/components/PlaceSkeleton';
import { useAppStore } from '../../../../store';
import { projectById } from '../../../../store/slices/projects/projectIndex';

import { useToast } from '../../../../shared/components/Toast';
import { useNow } from '../../../../shared/hooks/useNow';
import type { BranchScope } from '../../branches/branchScope';
import { useRecentlyDeletedBranches } from '../../hooks/useRecentlyDeletedBranches';
import { DeletedBranchRow } from './DeletedBranchRow';

type Props = {
  readonly scope: BranchScope;
};

export const RecentlyDeletedBranches = ({ scope }: Props) => {
  const { entries, isLoaded } = useRecentlyDeletedBranches({ scope });
  const projects = useAppStore((state) => state.projects);
  const restoreDeletedBranches = useAppStore((state) => state.restoreDeletedBranches);
  const forgetDeletedBranches = useAppStore((state) => state.forgetDeletedBranches);
  const reportError = useAppStore((state) => state.reportError);
  const { showToast } = useToast();
  const now = useNow(60_000);
  const bodyId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const projectNameOf = (entry: DeletedBranch): string =>
    projectById(projects, entry.projectId)?.name ?? 'a removed folder';

  const restore = async (entry: DeletedBranch) => {
    setBusyId(entry.id);
    try {
      await restoreDeletedBranches({ ids: [entry.id] });
      showToast({
        kind: 'success',
        message: `Restored ${entry.branch} to ${projectNameOf(entry)}.`,
      });
    } catch (error) {
      void reportError({ recovery: CHECK_STATE, title: "Couldn't restore the branch", error });
    } finally {
      setBusyId(null);
    }
  };

  const forget = async (entry: DeletedBranch) => {
    setBusyId(entry.id);
    try {
      await forgetDeletedBranches({ ids: [entry.id] });
      setConfirmId(null);
      showToast({ kind: 'success', message: `Deleted ${entry.branch} permanently.` });
    } catch (error) {
      void reportError({ recovery: CHECK_STATE, title: "Couldn't delete the branch", error });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-label="Recently deleted" className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={bodyId}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex min-h-9 items-center justify-between gap-2 rounded-sm px-1 text-left hover:bg-hover',
          FOCUS_RING,
        )}
      >
        <span className="flex items-center gap-2">
          <ChevronRight
            size={ICON_SIZE.row}
            aria-hidden
            className={cn(
              'shrink-0 text-faint-foreground motion-safe:transition-transform',
              isOpen && 'rotate-90',
            )}
          />
          <span className="text-ui text-foreground">Recently deleted</span>
        </span>
        <span className="text-meta text-faint-foreground">
          {isLoaded ? (
            <>
              <span className="tabular-nums">{entries.length}</span> ·{' '}
            </>
          ) : null}
          {DELETED_BRANCH_KEEP_DAYS} days to restore
        </span>
      </button>
      {isOpen ? (
        <Band variant="card">
          <div id={bodyId} className="flex flex-col gap-1 pb-1">
            {!isLoaded ? (
              <PlaceSkeleton shape="rows" label="Reading deleted branches" />
            ) : entries.length === 0 ? (
              <EmptyLine className="px-2 py-2 text-meta text-muted-foreground">
                Nothing deleted in the last {DELETED_BRANCH_KEEP_DAYS} days.
              </EmptyLine>
            ) : (
              <ul className="flex flex-col">
                {entries.map((entry) => (
                  <DeletedBranchRow
                    key={entry.id}
                    entry={entry}
                    projectName={projectNameOf(entry)}
                    now={now}
                    isBusy={busyId === entry.id}
                    isConfirming={confirmId === entry.id}
                    onRestore={() => void restore(entry)}
                    onArmForget={() => setConfirmId(entry.id)}
                    onForget={() => forget(entry)}
                    onCancel={() => setConfirmId(null)}
                  />
                ))}
              </ul>
            )}
            <p className="px-2 text-meta text-faint-foreground">
              Expired ones are released when you open this page.
            </p>
          </div>
        </Band>
      ) : null}
    </section>
  );
};
