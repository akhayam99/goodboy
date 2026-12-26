import { OPEN_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useState } from 'react';
import { FolderOpen, Trash2 } from '@goodboy/ui/icons';
import { Band, BandRow, Button, ConfirmPopover, ICON_SIZE, SectionHeader } from '@goodboy/ui';
import { useToast } from '../../../../shared/components/Toast';
import { useAppStore } from '../../../../store';
import {
  ARCHIVED_EVENT_LIMIT,
  ARCHIVED_EVENT_LIMIT_AFTER_DAYS,
  TRANSCRIPT_PERIOD_NEVER,
  transcriptPeriodOf,
} from '../../../../store/slices/storage/storageSettings';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import { formatInteger } from '../../../../shared/utils/formatInteger';
import { pluralize } from '../../../../shared/utils/pluralize';
import { revealLabelOf } from '../../../../shared/utils/revealLabelOf';
import { revealInFileManager } from '../../../../shared/lib/reveal';
import { appDataBytesOf } from '../../appDataBytesOf';
import { useStorageRun } from '../../hooks/useStorageRun';
import { StorageTranscriptPeriodRow } from './StorageTranscriptPeriodRow';

const PRUNE_CONFIRM =
  "Deletes the streamed transcript of every archived session: tool calls, streaming output, subagent activity. Final messages stay. This can't be undone.";

const ROW_LIMIT_NOTE = `Past ${formatInteger(ARCHIVED_EVENT_LIMIT)} events, the oldest go after ${ARCHIVED_EVENT_LIMIT_AFTER_DAYS} days.`;

const HistoryIcon = CONCEPT_ICONS.storage;

export const StorageHistory = () => {
  const stats = useAppStore((state) => state.storageStats);
  const pruneArchivedTranscripts = useAppStore((state) => state.pruneArchivedTranscripts);
  const reportError = useAppStore((state) => state.reportError);
  const { showToast } = useToast();
  const [isConfirming, setIsConfirming] = useState(false);
  const { isBusy, start } = useStorageRun({ key: 'storage:history' });
  const canDeleteAlone = useAppStore(
    (state) => transcriptPeriodOf({ settings: state.settings }) !== TRANSCRIPT_PERIOD_NEVER,
  );
  if (stats === null) {
    return null;
  }
  const folder = stats.appDataFolder;
  const copies = stats.snapshotCount;

  const onPrune = async () => {
    await start({
      actionId: 'storage.prune',
      failureTitle: "Couldn't prune archived transcripts",
      task: async () => {
        const deleted = await pruneArchivedTranscripts();
        setIsConfirming(false);
        showToast({
          kind: 'success',
          message: `Pruned ${formatInteger(deleted)} transcript event${deleted === 1 ? '' : 's'}`,
        });
      },
    });
  };

  const onReveal = () => {
    if (folder === null) {
      return;
    }
    void revealInFileManager({ path: folder }).catch((error: unknown) =>
      reportError({
        recovery: OPEN_FAILED,
        title: "Couldn't show the app data folder",
        error,
      }),
    );
  };

  return (
    <section
      id="storage-history"
      aria-label="Transcripts and app data"
      className="flex flex-col gap-tight"
    >
      <SectionHeader
        label="Transcripts and app data"
        meta={
          <span className="text-meta text-muted-foreground">
            {formatBytes({
              bytes: stats.archivedTranscriptBytes + appDataBytesOf({ stats }),
            })}
          </span>
        }
        icon={<HistoryIcon size={ICON_SIZE.row} aria-hidden />}
      />
      <Band variant="card">
        <BandRow>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-ui text-foreground">Archived transcripts</span>
            <span className="text-meta text-faint-foreground">
              Streamed events of {pluralize(stats.archivedSessionCount, 'archived session')}.
              {canDeleteAlone ? ` ${ROW_LIMIT_NOTE}` : ''}
            </span>
          </span>
          <span className="text-meta tabular-nums text-muted-foreground">
            {formatBytes({ bytes: stats.archivedTranscriptBytes })}
          </span>
          <ConfirmPopover
            role="danger"
            icon={<Trash2 size={ICON_SIZE.row} aria-hidden />}
            title="Prune archived transcripts?"
            description={PRUNE_CONFIRM}
            confirmLabel="Prune"
            width="w-96"
            isBusy={isBusy}
            isOpen={isConfirming}
            onConfirm={onPrune}
            onCancel={() => setIsConfirming(false)}
            trigger={() => (
              <Button
                variant="secondary"
                size="sm"
                disabled={stats.archivedTranscriptRows === 0}
                onClick={() => setIsConfirming(true)}
              >
                Prune
              </Button>
            )}
          />
        </BandRow>
        <StorageTranscriptPeriodRow />
        <BandRow>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-ui text-foreground">Saved versions</span>
            <span className="text-meta text-faint-foreground">
              Files as they were before each agent turn in your folders. Kept until 30 days after
              each session ends.
            </span>
          </span>
          <span className="text-meta tabular-nums text-muted-foreground">
            {formatBytes({ bytes: stats.savedVersionsBytes })}
          </span>
        </BandRow>
        <BandRow>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-ui text-foreground">App data</span>
            <span className="text-meta text-faint-foreground">
              Database {formatBytes({ bytes: stats.databaseBytes })}
              {copies === 0
                ? '.'
                : `, ${copies === 1 ? '1 safety copy' : `${copies} safety copies`} from updates ${formatBytes({ bytes: stats.snapshotBytes })}.`}
            </span>
          </span>
          <span className="text-meta tabular-nums text-muted-foreground">
            {formatBytes({ bytes: stats.databaseBytes + stats.snapshotBytes })}
          </span>
          {folder === null ? null : (
            <Button variant="ghost" size="sm" onClick={onReveal}>
              <FolderOpen size={ICON_SIZE.row} aria-hidden />
              {revealLabelOf()}
            </Button>
          )}
        </BandRow>
      </Band>
    </section>
  );
};
