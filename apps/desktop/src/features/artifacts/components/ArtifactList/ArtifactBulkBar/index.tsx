import { useState } from 'react';
import { Trash2 } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { ArtifactId, ArtifactStatus, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { BulkSelectionBar } from '../../../../../shared/components/BulkSelectionBar';
import { pluralize } from '../../../../../shared/utils/pluralize';

type Props = {
  readonly sessionId: SessionId;
  readonly artifactIds: ReadonlyArray<ArtifactId>;
  readonly total: number;
  readonly onClear: () => void;
  readonly onSelectAll: () => void;
};

type Deleted = {
  readonly artifactId: ArtifactId;
  readonly previous: ArtifactStatus;
};

export const ArtifactBulkBar = ({ sessionId, artifactIds, total, onClear, onSelectAll }: Props) => {
  const deleteArtifact = useAppStore((state) => state.deleteArtifact);
  const restoreArtifact = useAppStore((state) => state.restoreArtifact);
  const undoable = useAppStore((state) => state.undoable);
  const reportError = useAppStore((state) => state.reportError);
  const [isBusy, setIsBusy] = useState(false);

  const onDelete = async () => {
    setIsBusy(true);
    const done: Array<Deleted> = [];
    try {
      for (const artifactId of artifactIds) {
        const previous = await deleteArtifact({ sessionId, artifactId });
        if (previous !== null) {
          done.push({ artifactId, previous });
        }
      }
      onClear();
    } catch (error) {
      void reportError({
        recovery: CHECK_STATE,
        title: `Couldn't delete ${pluralize(artifactIds.length - done.length, 'artifact')}`,
        error,
      });
    } finally {
      setIsBusy(false);
    }
    if (done.length === 0) {
      return;
    }
    undoable({
      title: `Deleted ${pluralize(done.length, 'artifact')}`,
      message: 'They moved to Recently deleted.',
      undo: async () => {
        for (const { artifactId, previous } of done) {
          await restoreArtifact({ sessionId, artifactId, status: previous });
        }
      },
    });
  };

  return (
    <BulkSelectionBar
      count={artifactIds.length}
      total={total}
      isBusy={isBusy}
      onClear={onClear}
      onSelectAll={onSelectAll}
      verbs={[
        {
          id: 'delete',
          label: 'Delete',
          ariaLabel: 'Delete selected artifacts',
          title: 'Moves them to Recently deleted. Restore them any time.',
          tone: 'danger',
          icon: <Trash2 size={ICON_SIZE.row} aria-hidden />,
          isBusy,
          isDisabled: isBusy,
          onRun: () => void onDelete(),
        },
      ]}
    />
  );
};
