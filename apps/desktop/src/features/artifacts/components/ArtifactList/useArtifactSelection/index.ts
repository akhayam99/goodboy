import { useMemo, useRef, type RefObject } from 'react';
import type { ArtifactId } from '@goodboy/types';
import { useListSelection, type ListSelection } from '../../../../../shared/hooks/useListSelection';
import type { ArtifactListRow } from '../../../artifactListRows';
import type { ArtifactSelectionValue } from '../ArtifactSelectionContext';

type Params = {
  readonly rows: ReadonlyArray<ArtifactListRow>;
  readonly rowSelector: string;
  readonly visibleIds: ReadonlySet<string> | null;
};

type ArtifactSelection = {
  readonly listRef: RefObject<HTMLDivElement | null>;
  readonly selection: ListSelection<string>;
  readonly selectableIds: ReadonlyArray<string>;
  readonly selecting: ArtifactSelectionValue;
  readonly selectedArtifactIds: ReadonlyArray<ArtifactId>;
};

export const useArtifactSelection = ({
  rows,
  rowSelector,
  visibleIds,
}: Params): ArtifactSelection => {
  const listRef = useRef<HTMLDivElement>(null);
  const storedRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          row.target.kind === 'artifact' &&
          row.group !== 'deleted' &&
          (visibleIds === null || visibleIds.has(row.id)),
      ),
    [rows, visibleIds],
  );
  const selectableIds = useMemo(() => storedRows.map((row) => row.id), [storedRows]);
  const selection = useListSelection<string>({
    orderedIds: selectableIds,
    containerRef: listRef,
    rowSelector,
  });
  const { toggle, selectRange } = selection;
  const selecting = useMemo<ArtifactSelectionValue>(
    () => ({
      isChecked: selection.isSelected,
      onRowClick: selection.onRowClick,
      onToggle: ({ id, isRange }) => (isRange ? selectRange(id) : toggle(id)),
    }),
    [selection.isSelected, selection.onRowClick, selectRange, toggle],
  );
  const selectedArtifactIds = storedRows.flatMap((row) =>
    row.target.kind === 'artifact' && selection.isSelected(row.id) ? [row.target.artifactId] : [],
  );
  return { listRef, selection, selectableIds, selecting, selectedArtifactIds };
};
