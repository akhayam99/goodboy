import { useContext, useMemo } from 'react';
import { DockCellContext } from '../dockCellContext';
import { DOCK_BOTTOM_CAP } from '../dockGridCap';
import { DockPanelHostContext } from '../dockPanelHostContext';
import { Maximize, PanelBottom, PanelRight, Restore } from '../icons';
import { glyphsOfShortcut } from '../shortcutGlyphs';
import type { MenuEntry } from '../components/ContextMenu/menuTypes';

const NO_ENTRIES: ReadonlyArray<MenuEntry> = [];

const MAXIMIZE_SHORTCUT = 'dock.maximize';

export const useDockPanelEntries = (): ReadonlyArray<MenuEntry> => {
  const host = useContext(DockPanelHostContext);
  const key = useContext(DockCellContext);
  return useMemo((): ReadonlyArray<MenuEntry> => {
    if (host === null || key === null) {
      return NO_ENTRIES;
    }
    const { onMove, onMaximize, onRestore } = host;
    const isBottom = host.bottomKeys.includes(key);
    const canMove =
      !host.isYielded &&
      onMove !== undefined &&
      (isBottom || host.bottomKeys.length < DOCK_BOTTOM_CAP);
    const glyphs = glyphsOfShortcut({ id: MAXIMIZE_SHORTCUT });
    const hint = glyphs === '' ? null : glyphs;
    const entries: Array<MenuEntry> = [];
    if (canMove) {
      entries.push({
        kind: 'item',
        key: 'dock.move',
        label: isBottom ? 'Move to the right' : 'Move to the bottom',
        icon: isBottom ? PanelRight : PanelBottom,
        onSelect: () =>
          void onMove({
            key,
            unit: 'panel',
            target: isBottom ? { at: 'page' } : { at: 'bottom', index: host.bottomKeys.length },
            isKeyboard: true,
          }),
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
