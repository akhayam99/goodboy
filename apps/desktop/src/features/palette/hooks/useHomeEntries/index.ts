import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { selectIsHomeShown } from '../../../../shared/navigation/selectIsHomeShown';
import type { PaletteEntry } from '../../types';
import { DEFAULT_HOME_ENTRIES } from '../../../home/layout/defaultHomeLayout';
import { homePaletteEntries } from '../../../home/layout/homePaletteEntries';
import { HOME_LAYOUT_KEY } from '../../../home/layout/layoutTypes';
import { parseHomeLayout } from '../../../home/layout/parseHomeLayout';

const NO_ENTRIES: ReadonlyArray<PaletteEntry> = [];

export const useHomeEntries = (): ReadonlyArray<PaletteEntry> => {
  const isHomeShown = useAppStore((state) => selectIsHomeShown({ state }));
  const raw = useAppStore((state) =>
    state.currentWorkspaceId === null
      ? null
      : (state.workspaceValues[state.currentWorkspaceId]?.[HOME_LAYOUT_KEY] ?? null),
  );
  return useMemo(
    () =>
      isHomeShown
        ? homePaletteEntries({ entries: parseHomeLayout({ raw }) ?? DEFAULT_HOME_ENTRIES })
        : NO_ENTRIES,
    [isHomeShown, raw],
  );
};
