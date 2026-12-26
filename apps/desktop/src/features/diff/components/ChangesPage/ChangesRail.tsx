import { useCallback, useMemo, useRef } from 'react';
import type { FileDiff } from '@goodboy/types';
import type { FilesReading } from '../../hooks/useFilesReading';
import type { FileReview } from '../../hooks/useFileReview';
import type { FileFind } from '../../hooks/useFileFind';
import { ChangeTree } from '../ChangeTree';
import { AllFilesTree } from '../ChangeTree/AllFilesTree';
import type { ShownParams } from '../ChangeTree/ModeControl';
import type { DiffFileActions } from '../DiffView/types';

type Props = {
  readonly review: FileReview;
  readonly reading: FilesReading | null;
  readonly worktreePath: string | null;
  readonly total: number;
  readonly left: number | null;
  readonly find: FileFind;
  readonly isReadOnly: boolean;
  readonly fileActions: DiffFileActions | null;
  readonly onLeave: () => void;
};

export const ChangesRail = ({
  review,
  reading,
  worktreePath,
  total,
  left,
  find,
  isReadOnly,
  fileActions,
  onLeave,
}: Props) => {
  const filterRef = useRef<HTMLInputElement | null>(null);
  const { query, setQuery, isLeftOnly, setIsLeftOnly, clearFilters } = review;
  const isAll = reading?.isAll === true;
  const selectMode = reading?.selectMode ?? null;
  const { fileViewed: viewed, order } = review;
  const head = useMemo(
    () => ({
      shown: isAll ? ('all' as const) : isLeftOnly ? ('left' as const) : ('changed' as const),
      onShown: ({ shown }: ShownParams) => {
        selectMode?.(shown === 'all' ? 'all' : 'changed');
        setIsLeftOnly(shown === 'left');
      },
      hasAllFiles: selectMode !== null,
      left: isReadOnly ? null : left,
      find,
      query,
      onQuery: setQuery,
      filterRef,
      order: isAll ? null : order,
    }),
    [find, isAll, isReadOnly, left, order, query, selectMode, setQuery, setIsLeftOnly, isLeftOnly],
  );
  const toggleViewed = useCallback(
    (file: FileDiff) => viewed.onToggle(file, viewed.stateOf(file) !== 'viewed'),
    [viewed],
  );
  return (
    <ChangeTree
      tree={review.tree}
      allFiles={review.allFiles}
      total={total}
      head={head}
      onClear={clearFilters}
      activePath={review.activePath}
      collapsed={review.collapsed}
      onToggleFolder={review.toggleFolder}
      onPick={reading?.pickFile ?? review.jumpTo}
      stateOf={viewed.stateOf}
      kindsOf={review.kindsOf}
      isReadOnly={isReadOnly}
      onToggleViewed={toggleViewed}
      fileActions={fileActions}
      onLeave={onLeave}
      listSlot={
        reading !== null && reading.isAll && worktreePath !== null
          ? ({ hasDelta }) => (
              <AllFilesTree
                key={worktreePath}
                sessionDir={worktreePath}
                files={review.allFiles}
                query={review.query}
                activePath={reading.openFile?.relPath ?? review.activePath}
                expanded={reading.expanded}
                onSetExpanded={reading.setFolderExpanded}
                stateOf={viewed.stateOf}
                onPickChanged={reading.pickFile}
                onPickUnchanged={reading.pickUnchanged}
                hasDelta={hasDelta}
              />
            )
          : undefined
      }
    />
  );
};
