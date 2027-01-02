import type { SessionId } from '@goodboy/types';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import type { AppState } from '../../../types';
import { shellPanelsOf } from '../shellPanelsOf';
import {
  EMPTY_DRAWER_GRID,
  TERMINAL_PANEL_KEYS,
  type OpenDrawer,
  type TerminalPanelKey,
} from '../state';
import { terminalPanelsOf } from './terminalPanelsOf';
import type { StageAddress } from '../../../../shared/navigation/stageAddress';

type Params = {
  readonly state: StageAddress & Pick<AppState, 'drawer' | 'drawerBack' | 'terminalPanelView'>;
  readonly key: string;
};

type TerminalEntry = Extract<OpenDrawer, { readonly kind: 'terminal' }>;

const CACHE_LIMIT = 24;

const cache = new Map<string, TerminalEntry>();

type KeyParams = {
  readonly key: string;
};

export const terminalPanelKeyFrom = ({ key }: KeyParams): TerminalPanelKey | null =>
  TERMINAL_PANEL_KEYS.find((candidate) => candidate === key) ?? null;

type CachedParams = {
  readonly key: TerminalPanelKey;
  readonly sessionId: SessionId | null;
  readonly shellId: TerminalTabId;
};

const cachedEntryOf = ({ key, sessionId, shellId }: CachedParams): TerminalEntry => {
  const id = `${key}|${sessionId ?? ''}|${shellId}`;
  const found = cache.get(id);
  if (found !== undefined) {
    return found;
  }
  if (cache.size >= CACHE_LIMIT) {
    cache.clear();
  }
  const entry: TerminalEntry = { kind: 'terminal', sessionId, payload: { terminalId: shellId } };
  cache.set(id, entry);
  return entry;
};

export const terminalPanelEntryOf = ({ state, key }: Params): OpenDrawer | null => {
  const panelKey = terminalPanelKeyFrom({ key });
  if (panelKey === null) {
    return null;
  }
  const grid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
  const first = shellPanelsOf({ state })
    .tools.flat()
    .find((panel) => panel.kind === 'terminal');
  const panels = terminalPanelsOf({ grid });
  if (first === undefined || first.kind !== 'terminal' || panels.length < 2) {
    return null;
  }
  if (panelKey === 'terminal') {
    const isElsewhere = panels.some(
      (panel) => panel.key !== 'terminal' && panel.shells.includes(first.payload.terminalId),
    );
    const own = panels.find((panel) => panel.key === 'terminal')?.shells[0];
    return isElsewhere && own !== undefined
      ? cachedEntryOf({ key: panelKey, sessionId: first.sessionId, shellId: own })
      : null;
  }
  const panel = panels.find((candidate) => candidate.key === panelKey);
  if (panel === undefined) {
    return null;
  }
  const chosen = state.terminalPanelView?.active[panelKey];
  const shellId = chosen !== undefined && panel.shells.includes(chosen) ? chosen : panel.shells[0];
  return shellId === undefined
    ? null
    : cachedEntryOf({ key: panelKey, sessionId: first.sessionId, shellId });
};
