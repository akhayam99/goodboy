import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { Trash2 } from '@goodboy/ui/icons';
import { Button, EmptyLine, ICON_SIZE, SelectionBar, SelectionConfirm } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useToast } from '../../../../shared/components/Toast';
import type { StorageArtifact } from '../../../../store/slices/storage/types';

import { formatBytes } from '../../../../shared/utils/formatBytes';
import { pluralize } from '../../../../shared/utils/pluralize';
import { storageScopeLabel } from '../../storageScopeLabel';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { useStorageRun } from '../../hooks/useStorageRun';

type Props = {
  readonly artifacts: ReadonlyArray<StorageArtifact>;
  readonly suggested: ReadonlyArray<StorageArtifact>;
  readonly suggestAfterDays: number;
  readonly selected: ReadonlySet<string>;
  readonly total: number;
  readonly isConfirming: boolean;
  readonly onStart: () => void;
  readonly onArm: () => void;
  readonly onCancel: () => void;
  readonly onClear: () => void;
  readonly onSelectAll: () => void;
  readonly onDone: () => void;
};

type TallyParams = {
  readonly artifacts: ReadonlyArray<StorageArtifact>;
};

const bytesOf = ({ artifacts }: TallyParams): number =>
  artifacts.reduce((sum, artifact) => sum + (artifact.sizeBytes ?? 0), 0);

export const ArtifactBulkDeleteBar = ({
  artifacts,
  suggested,
  suggestAfterDays,
  selected,
  total,
  isConfirming,
  onStart,
  onArm,
  onCancel,
  onClear,
  onSelectAll,
  onDone,
}: Props) => {
  const deleteStorageArtifacts = useAppStore((state) => state.deleteStorageArtifacts);
  const reportError = useAppStore((state) => state.reportError);
  const { showToast } = useToast();
  const { isBusy, start } = useStorageRun({ key: 'storage:selected-artifacts' });
  const chosen = artifacts.filter((artifact) => selected.has(artifact.id));
  const rule = `Session deleted over ${suggestAfterDays} days ago and not used for ${2 * suggestAfterDays}.`;

  if (chosen.length === 0) {
    if (suggested.length === 0) {
      return (
        <EmptyLine className="px-2 text-meta text-faint-foreground">
          Nothing unused to delete. {rule}
        </EmptyLine>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-default px-2 py-2">
        <Button
          {...actionButtonLookOf({ verb: 'artifact.delete', variant: 'secondary' })}
          size="sm"
          onClick={onStart}
        >
          <Trash2 size={ICON_SIZE.row} aria-hidden />
          Delete {suggested.length} unused {storageScopeLabel({ workspaceName: null })} ·{' '}
          {formatBytes({ bytes: bytesOf({ artifacts: suggested }) })}
        </Button>
        <span className="text-meta text-faint-foreground">
          {rule} Deleting removes the copy on disk and the record in Goodboy.
        </span>
      </div>
    );
  }

  const onConfirm = async () => {
    const isDone = await start({
      actionId: 'storage.delete-artifacts',
      failureTitle: "Couldn't delete the artifacts",
      task: async () => {
        const outcome = await deleteStorageArtifacts({
          ids: chosen.map((artifact) => artifact.id),
          isSkippingKept: true,
        });
        if (outcome.skipped.length > 0) {
          showToast({
            kind: 'warning',
            message: `${pluralize(outcome.skipped.length, 'artifact')} skipped, you chose to keep ${outcome.skipped.length === 1 ? 'it' : 'them'}.`,
          });
        }
        const failure = outcome.failed[0];
        if (failure !== undefined) {
          void reportError({
            recovery: CHECK_STATE,
            title: `Couldn't delete ${pluralize(outcome.failed.length, 'artifact')}`,
            error: new Error(failure.message),
          });
        }
      },
    });
    if (isDone) {
      onDone();
    }
  };

  return (
    <SelectionBar
      placement="sticky"
      count={chosen.length}
      total={total}
      verbs={[
        {
          id: 'delete',
          label: 'Delete',
          ariaLabel: 'Delete selected artifacts',
          tone: 'danger',
          icon: <Trash2 size={ICON_SIZE.row} aria-hidden />,
          isDisabled: isBusy,
          onRun: onArm,
        },
      ]}
      onClear={onClear}
      onSelectAll={onSelectAll}
      clearShortcut="selection.clear"
      selectAllShortcut="selection.all"
      onDismissConfirm={onCancel}
      confirm={
        isConfirming ? (
          <SelectionConfirm
            role="danger"
            icon={<Trash2 size={ICON_SIZE.row} aria-hidden />}
            title={`Delete ${pluralize(chosen.length, 'artifact')} (${formatBytes({ bytes: bytesOf({ artifacts: chosen }) })})?`}
            description="Their copies on disk and their records in Goodboy go away."
            confirmLabel="Delete"
            isConfirmDisabled={chosen.length === 0}
            isBusy={isBusy}
            onConfirm={onConfirm}
            onCancel={onCancel}
          />
        ) : null
      }
    />
  );
};
