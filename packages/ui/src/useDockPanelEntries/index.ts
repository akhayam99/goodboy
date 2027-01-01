import { useContext, useMemo } from 'react';
import { DockCellContext } from '../dockCellContext';
import { DockPanelHostContext, type DockPanelHost } from '../dockPanelHostContext';
import { LayoutGrid, Maximize, Restore } from '../icons';
import { PANE_SIDE_WORDS } from '../paneSideWords';
import { glyphsOfShortcut } from '../shortcutGlyphs';
import type { MenuEntry, MenuItemEntry } from '../components/ContextMenu/menuTypes';

const NO_ENTRIES: ReadonlyArray<MenuEntry> = [];

const MAXIMIZE_SHORTCUT = 'dock.maximize';

type MoveParams = {
  readonly key: string;
  readonly placesOf: NonNullable<DockPanelHost['placesOf']>;
  readonly onMove: NonNullable<DockPanelHost['onMove']>;
};

const pickPlaceOf =
  ({ key, placesOf, onMove }: MoveParams): MenuItemEntry['onSelect'] =>
  (choice) => {
    const place = placesOf({ key }).find(({ side }) => side === choice);
    if (place !== undefined && !place.isCurrent) {
      void onMove({ key, unit: 'panel', target: place.target, isKeyboard: true });
    }
  };

const moveEntryOf = ({ key, placesOf, onMove }: MoveParams): MenuItemEntry => ({
  kind: 'item',
  key: 'dock.move',
  label: 'Move',
  icon: LayoutGrid,
  choicesOf: () =>
    placesOf({ key }).map(({ side, isCurrent }) => ({
      id: side,
      label: PANE_SIDE_WORDS[side],
      isCurrent,
    })),
  onSelect: pickPlaceOf({ key, placesOf, onMove }),
});

export const useDockPanelEntries = (): ReadonlyArray<MenuEntry> => {
  const host = useContext(DockPanelHostContext);
  const key = useContext(DockCellContext);
  return useMemo((): ReadonlyArray<MenuEntry> => {
    if (host === null || key === null) {
      return NO_ENTRIES;
    }
    const { placesOf, onMove, onMaximize, onRestore } = host;
    const glyphs = glyphsOfShortcut({ id: MAXIMIZE_SHORTCUT });
    const hint = glyphs === '' ? null : glyphs;
    const entries: Array<MenuEntry> = [];
    if (!host.isYielded && onMove !== undefined && placesOf !== undefined) {
      entries.push(moveEntryOf({ key, placesOf, onMove }));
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
