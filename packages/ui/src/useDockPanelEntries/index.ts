import { useContext, useMemo } from 'react';
import { DockCellContext } from '../dockCellContext';
import { DockPanelHostContext, type DockPanelHost } from '../dockPanelHostContext';
import type { DockPanelPlace } from '../dockPanelPlace';
import { LayoutGrid, Maximize, Restore } from '../icons';
import { PANE_SIDE_WORDS } from '../paneSideWords';
import { glyphsOfShortcut } from '../shortcutGlyphs';
import type { MenuEntry, MenuItemEntry } from '../components/ContextMenu/menuTypes';

const NO_ENTRIES: ReadonlyArray<MenuEntry> = [];

const MAXIMIZE_SHORTCUT = 'dock.maximize';

type PickParams = {
  readonly key: string;
  readonly places: ReadonlyArray<DockPanelPlace>;
  readonly onMove: NonNullable<DockPanelHost['onMove']>;
};

const pickPlaceOf =
  ({ key, places, onMove }: PickParams): NonNullable<MenuItemEntry['onSelect']> =>
  (choice) => {
    const place = places.find(({ side }) => side === choice);
    if (place !== undefined && !place.isCurrent) {
      void onMove({ key, unit: 'panel', target: place.target, isKeyboard: true });
    }
  };

export const useDockPanelEntries = (): ReadonlyArray<MenuEntry> => {
  const host = useContext(DockPanelHostContext);
  const key = useContext(DockCellContext);
  return useMemo((): ReadonlyArray<MenuEntry> => {
    if (host === null || key === null) {
      return NO_ENTRIES;
    }
    const { onMove, onMaximize, onRestore } = host;
    const places = host.isYielded ? [] : (host.placesOf?.({ key }) ?? []);
    const glyphs = glyphsOfShortcut({ id: MAXIMIZE_SHORTCUT });
    const hint = glyphs === '' ? null : glyphs;
    const entries: Array<MenuEntry> = [];
    if (onMove !== undefined && places.length > 0) {
      entries.push({
        kind: 'item',
        key: 'dock.move',
        label: 'Move',
        icon: LayoutGrid,
        choices: places.map(({ side, isCurrent }) => ({
          id: side,
          label: PANE_SIDE_WORDS[side],
          isCurrent,
        })),
        onSelect: pickPlaceOf({ key, places, onMove }),
      });
    }
    if (host.isMaximized && onRestore !== undefined) {
      entries.push({
        kind: 'item',
        key: 'dock.restore',
        label: 'Restore',
        icon: Restore,
        hint,
        onSelect: () => onRestore(),
      });
    }
    if (!host.isYielded && onMaximize !== undefined) {
      entries.push({
        kind: 'item',
        key: 'dock.maximize',
        label: 'Maximize',
        icon: Maximize,
        hint,
        onSelect: () => onMaximize({ key }),
      });
    }
    return entries;
  }, [host, key]);
};
