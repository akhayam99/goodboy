import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { STORED_DOCK_GRID_VERSION } from './STORED_DOCK_GRID_VERSION';
import { DOCK_BOTTOM_CAP, DOCK_BOTTOM_HEIGHT_PX, DOCK_GRID_CAP } from '@goodboy/ui';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { bottomOf } from '../dockBottom/bottomOf';
import { stageOf } from '../dockStage/stageOf';
import { layoutOf } from '../dockTabs/layoutOf';
import {
  TERMINAL_PANEL_KEYS,
  WORKSPACE_TOOL_KINDS,
  type DrawerContent,
  type DrawerFocus,
  type DrawerGrid,
  type DrawerGridSplits,
  type DrawerGridTabs,
  type DrawerGridTerminals,
  type TerminalPanelAt,
  type DrawerGridWidths,
  type OpenDrawer,
  type WorkspaceToolKind,
} from '../state';

const TOOL_KINDS = WORKSPACE_TOOL_KINDS;

const STAGE_GUEST_CAP = 2;

type GridParams = {
  readonly grid: DrawerGrid;
};

type RawParams = {
  readonly raw: string;
};

type ValueParams = {
  readonly value: unknown;
};

type EntryParams = {
  readonly kind: WorkspaceToolKind;
  readonly sessionId: SessionId | null;
  readonly payload: unknown;
};

type KindsParams = ValueParams & {
  readonly kinds: ReadonlyArray<DrawerContent['kind']>;
};

const toolKindOf = ({ value }: ValueParams): WorkspaceToolKind | null =>
  TOOL_KINDS.find((kind) => kind === value) ?? null;

const storedSessionIdOf = ({ value }: ValueParams): SessionId | null | undefined => {
  if (value === null) {
    return null;
  }
  return typeof value === 'string' && value !== '' ? brandId<SessionId>({ value }) : undefined;
};

const storedEntryOf = ({ kind, sessionId, payload }: EntryParams): OpenDrawer | null => {
  if (kind === 'terminal') {
    if (!isRecord(payload) || typeof payload.terminalId !== 'string') {
      return null;
    }
    const terminalId = brandId<TerminalTabId>({ value: payload.terminalId });
    return sessionId === null
      ? { kind, sessionId, payload: { terminalId } }
      : { kind, sessionId, payload: { terminalId } };
  }
  if (kind === 'pull-request') {
    if (sessionId === null || !isRecord(payload) || typeof payload.mountId !== 'string') {
      return null;
    }
    const mountId = brandId<MountId>({ value: payload.mountId });
    return { kind, sessionId, payload: { mountId } };
  }
  if (payload !== null) {
    return null;
  }
  if (kind === 'ask') {
    return sessionId === null ? null : { kind, sessionId, payload };
  }
  return sessionId === null ? { kind, sessionId, payload } : { kind, sessionId, payload };
};

const panelOf = ({ value }: ValueParams): OpenDrawer | null => {
  if (!isRecord(value)) {
    return null;
  }
  const kind = toolKindOf({ value: value.kind });
  const sessionId = storedSessionIdOf({ value: value.sessionId });
  if (kind === null || sessionId === undefined) {
    return null;
  }
  return storedEntryOf({ kind, sessionId, payload: value.payload ?? null });
};

const columnsOf = ({ value }: ValueParams): DrawerGrid['columns'] | null => {
  if (!Array.isArray(value) || value.length > TOOL_KINDS.length) {
    return null;
  }
  const columns: Array<ReadonlyArray<OpenDrawer>> = [];
  for (const column of value) {
    if (!Array.isArray(column) || column.length === 0 || column.length > TOOL_KINDS.length) {
      return null;
    }
    const panels = column.map((panel) => panelOf({ value: panel }));
    if (panels.some((panel) => panel === null)) {
      return null;
    }
    columns.push(panels.filter((panel): panel is OpenDrawer => panel !== null));
  }
  const kinds = columns.flat().map((panel) => panel.kind);
  return new Set(kinds).size === kinds.length ? columns : null;
};

type TabsParams = ValueParams & {
  readonly columns: DrawerGrid['columns'];
};

const tabsOf = ({ value, columns }: TabsParams): DrawerGridTabs => {
  if (!isRecord(value)) {
    return {};
  }
  const claimed = new Set<string>();
  const entries = Object.entries(value).flatMap(([lead, tab]) => {
    const column = columns.find((candidate) => candidate.some((panel) => panel.kind === lead));
    if (column === undefined || !isRecord(tab) || !Array.isArray(tab.keys)) {
      return [];
    }
    const listed: ReadonlyArray<unknown> = tab.keys;
    const keys = listed.filter(
      (key, at): key is string =>
        typeof key === 'string' &&
        listed.indexOf(key) === at &&
        column.some((panel) => panel.kind === key),
    );
    if (
      keys.length < 2 ||
      keys.length !== listed.length ||
      !keys.includes(lead) ||
      keys.some((key) => claimed.has(key))
    ) {
      return [];
    }
    keys.forEach((key) => claimed.add(key));
    const first = keys[0] ?? lead;
    return [[lead, { keys, active: keys.find((key) => key === tab.active) ?? first }] as const];
  });
  return Object.fromEntries(entries);
};

type BottomParams = TabsParams & {
  readonly tabs: DrawerGridTabs;
};

const bottomKeysOf = ({ value, columns, tabs }: BottomParams): ReadonlyArray<string> | null => {
  if (!isRecord(value)) {
    return [];
  }
  const listed: ReadonlyArray<unknown> = Array.isArray(value.keys) ? value.keys : [];
  const grouped = new Set(Object.values(tabs).flatMap((tab) => tab.keys));
  const kinds = columns.flat().map((panel) => panel.kind);
  const keys = listed.filter(
    (key, at): key is string =>
      typeof key === 'string' &&
      listed.indexOf(key) === at &&
      kinds.some((kind) => kind === key) &&
      !grouped.has(key),
  );
  if (keys.length !== listed.length || keys.length > DOCK_BOTTOM_CAP) {
    return null;
  }
  return keys;
};

type StageParams = TabsParams & {
  readonly tabs: DrawerGridTabs;
  readonly bottom: ReadonlyArray<string>;
  readonly extras: ReadonlyArray<string>;
};

const stageKeysOf = ({
  value,
  columns,
  tabs,
  bottom,
  extras,
}: StageParams): ReadonlyArray<string> => {
  if (!isRecord(value) || !Array.isArray(value.keys)) {
    return [];
  }
  const listed: ReadonlyArray<unknown> = value.keys;
  const grouped = new Set(Object.values(tabs).flatMap((tab) => tab.keys));
  const kinds = columns.flat().map((panel) => panel.kind);
  return listed
    .filter(
      (key, at): key is string =>
        typeof key === 'string' &&
        listed.indexOf(key) === at &&
        (kinds.some((kind) => kind === key) || extras.includes(key)) &&
        !grouped.has(key) &&
        !bottom.includes(key),
    )
    .slice(0, STAGE_GUEST_CAP);
};

const bottomHeightOf = ({ value }: ValueParams): number | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }
  const height = value.height;
  return typeof height === 'number' &&
    Number.isFinite(height) &&
    height >= DOCK_BOTTOM_HEIGHT_PX.min
    ? Math.round(height)
    : undefined;
};

const isWithinCap = ({ columns }: Pick<TabsParams, 'columns'>): boolean =>
  columns.length <= DOCK_GRID_CAP.columns &&
  columns.every((column) => column.length <= DOCK_GRID_CAP.rows);

const usedOf = ({ value, kinds }: KindsParams): DrawerGrid['used'] => {
  const listed: ReadonlyArray<unknown> = Array.isArray(value) ? value : [];
  const known = listed.flatMap((item) => kinds.filter((kind) => kind === item));
  const used = known.filter((kind, index) => known.indexOf(kind) === index);
  return [...kinds.filter((kind) => !used.includes(kind)), ...used];
};

const storedFocusOf = ({ value, kinds }: KindsParams): DrawerFocus => {
  if (!isRecord(value)) {
    return { at: 'page' };
  }
  if (value.at === 'detail') {
    return { at: 'detail' };
  }
  const kind = kinds.find((known) => known === value.kind);
  return value.at === 'tool' && kind !== undefined ? { at: 'tool', kind } : { at: 'page' };
};

const widthsOf = ({ value }: ValueParams): DrawerGridWidths => {
  if (!isRecord(value)) {
    return {};
  }
  return Object.fromEntries(
    [...TOOL_KINDS, ...TERMINAL_PANEL_KEYS.filter((key) => key !== 'terminal')].flatMap((kind) => {
      const width = value[kind];
      return typeof width === 'number' && Number.isFinite(width) && width > 0
        ? [[kind, Math.round(width)] as const]
        : [];
    }),
  );
};

type TerminalsParams = ValueParams & {
  readonly columns: DrawerGrid['columns'];
};

const MAX_TERMINAL_INDEX = 16;

const indexOf = ({ value }: ValueParams): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < MAX_TERMINAL_INDEX
    ? value
    : null;

const terminalAtOf = ({ value }: ValueParams): TerminalPanelAt | null => {
  if (!isRecord(value) || typeof value.isAlone !== 'boolean') {
    return null;
  }
  const column = indexOf({ value: value.column });
  const row = indexOf({ value: value.row });
  return column === null || row === null ? null : { column, row, isAlone: value.isAlone };
};

const terminalsOf = ({ value, columns }: TerminalsParams): DrawerGridTerminals | undefined => {
  if (!isRecord(value) || !columns.some((column) => column.some((p) => p.kind === 'terminal'))) {
    return undefined;
  }
  const claimed = new Set<string>();
  const entries = TERMINAL_PANEL_KEYS.flatMap((key) => {
    const panel = value[key];
    if (!isRecord(panel) || !Array.isArray(panel.shells)) {
      return [];
    }
    const listed: ReadonlyArray<unknown> = panel.shells;
    const shells = listed.filter(
      (id): id is string =>
        typeof id === 'string' &&
        id !== '' &&
        listed.indexOf(id) === listed.lastIndexOf(id) &&
        !claimed.has(id),
    );
    const side = panel.side === 'right' || panel.side === 'down' ? panel.side : null;
    if (key !== 'terminal' && (side === null || shells.length === 0)) {
      return [];
    }
    shells.forEach((id) => claimed.add(id));
    const at = key === 'terminal' ? null : terminalAtOf({ value: panel.at });
    return [
      [
        key,
        {
          shells: shells.map((id) => brandId<TerminalTabId>({ value: id })),
          side: key === 'terminal' ? null : side,
          ...(at === null ? {} : { at }),
        },
      ] as const,
    ];
  });
  return entries.length === 0 ? undefined : Object.fromEntries(entries);
};

const isSplitKey = ({ value }: ValueParams): boolean => {
  if (typeof value !== 'string') {
    return false;
  }
  const kinds = value.split('/');
  return kinds.length === 2 && kinds.every((kind) => toolKindOf({ value: kind }) !== null);
};

const splitsOf = ({ value }: ValueParams): DrawerGridSplits => {
  if (!isRecord(value)) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, share]) =>
      isSplitKey({ value: key }) &&
      typeof share === 'number' &&
      Number.isFinite(share) &&
      share > 0 &&
      share < 1
        ? [[key, share] as const]
        : [],
    ),
  );
};

export const storedDockGridOf = ({ grid }: GridParams): string =>
  JSON.stringify({
    version: STORED_DOCK_GRID_VERSION,
    columns: grid.columns,
    used: grid.used,
    focus: grid.focus,
    widths: grid.widths,
    ...(grid.tabs === undefined || Object.keys(grid.tabs).length === 0 ? {} : { tabs: grid.tabs }),
    ...(Object.keys(grid.splits).length === 0 ? {} : { splits: grid.splits }),
    ...(grid.terminals === undefined ? {} : { terminals: grid.terminals }),
    ...(grid.bottom === undefined ? {} : { bottom: grid.bottom }),
    ...(grid.stage === undefined ? {} : { stage: grid.stage }),
  });

export const parseStoredDockGrid = ({ raw }: RawParams): DrawerGrid | null => {
  let value: unknown = null;
  try {
    value = JSON.parse(raw);
  } catch {
    value = null;
  }
  if (!isRecord(value) || value.version !== STORED_DOCK_GRID_VERSION) {
    return null;
  }
  const columns = columnsOf({ value: value.columns });
  if (columns === null) {
    return null;
  }
  const tabs = tabsOf({ value: value.tabs, columns });
  const bottomKeys = bottomKeysOf({ value: value.bottom, columns, tabs });
  if (bottomKeys === null) {
    return null;
  }
  const terminals = terminalsOf({ value: value.terminals, columns });
  const stageKeys = stageKeysOf({
    value: value.stage,
    columns,
    tabs,
    bottom: bottomKeys,
    extras: Object.keys(terminals ?? {}).filter((key) => key !== 'terminal'),
  });
  if (
    !isWithinCap({
      columns: layoutOf({ columns, tabs, bottom: bottomKeys, stage: stageKeys }).columns,
    })
  ) {
    return null;
  }
  const kinds = columns.flat().map((panel) => panel.kind);
  return {
    columns,
    ...(Object.keys(tabs).length === 0 ? {} : { tabs }),
    used: usedOf({ value: value.used, kinds }),
    focus: storedFocusOf({ value: value.focus, kinds }),
    widths: widthsOf({ value: value.widths }),
    splits: splitsOf({ value: value.splits }),
    ...(terminals === undefined ? {} : { terminals }),
    ...bottomOf({ keys: bottomKeys, height: bottomHeightOf({ value: value.bottom }) }),
    ...stageOf({ keys: stageKeys }),
  };
};
