import { isNullableString } from '../../shared/utils/isNullableString';
import { brandId, type AgentId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { deleteSetting, listSettingsWithPrefix, setSetting } from '@goodboy/db';
import { tauriDatabase } from '../../shared/lib/db';
import { storedStudioOf } from '../../store/slices/navigation/storedStudioOf';
import {
  EMPTY_FOCUS,
  type ActivityAgentFocus,
  type Focus,
  type Location,
  type RunGroupFocus,
  type RunViewFocus,
  type SessionView,
} from '../../store/slices/navigation/types';

const WINDOW_LAYOUT_PREFIX = 'window.layout.';

const MAX_LAYOUT_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export type WindowLayout = {
  readonly label: string;
  readonly workspaceId: WorkspaceId;
  readonly location: Location;
  readonly at: number;
};

const isWorkspaceId = (value: unknown): value is WorkspaceId => typeof value === 'string';

const isSessionId = (value: unknown): value is SessionId => typeof value === 'string';

const isViewLens = (value: unknown): value is SessionView['lens'] => isNullableString({ value });

const isViewAgentId = (value: unknown): value is SessionView['agentId'] =>
  isNullableString({ value });

const isViewTarget = (value: unknown): value is SessionView['target'] =>
  value === null || isRecord(value);

const isDrawer = (value: unknown): value is Focus['drawer'] => isRecord(value);

const isStudio = (value: unknown): value is Location['studio'] => isRecord(value);

type PlaceParams = {
  readonly value: unknown;
};

const placeOf = ({ value }: PlaceParams): Location['place'] | null => {
  if (!isRecord(value)) {
    return null;
  }
  if (value.at === 'board' || value.at === 'home') {
    return { at: value.at };
  }
  const sessionId = value.sessionId;
  if (value.at !== 'session' || !isSessionId(sessionId)) {
    return null;
  }
  const view = value.view;
  if (!isRecord(view)) {
    return null;
  }
  const lens = view.lens;
  const agentId = view.agentId;
  const target = view.target;
  if (!isViewLens(lens) || !isViewAgentId(agentId) || !isViewTarget(target)) {
    return null;
  }
  return { at: 'session', sessionId, view: { lens, agentId, target } };
};

const runGroupOf = ({ value }: PlaceParams): RunGroupFocus | null => {
  if (!isRecord(value) || typeof value.groupKey !== 'string' || value.groupKey === '') {
    return null;
  }
  const mountPath = value.mountPath;
  if (mountPath !== null && typeof mountPath !== 'string') {
    return null;
  }
  return { groupKey: value.groupKey, mountPath };
};

const foldsOf = ({ value }: PlaceParams): Readonly<Record<string, boolean>> | null => {
  if (!isRecord(value)) {
    return null;
  }
  const folds = Object.entries(value).filter(
    (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
  );
  return folds.length === 0 ? null : Object.fromEntries(folds);
};

const runViewOf = ({ value }: PlaceParams): RunViewFocus | null => {
  if (!isRecord(value) || typeof value.agentId !== 'string' || value.agentId === '') {
    return null;
  }
  const openKey = value.openKey;
  if (openKey !== null && typeof openKey !== 'string') {
    return null;
  }
  const story = value.storyAgentId;
  const requestIndex = value.requestIndex;
  const folds = foldsOf({ value: value.folds });
  return {
    agentId: brandId<AgentId>({ value: value.agentId }),
    openKey,
    ...(typeof story === 'string' &&
      story !== '' && { storyAgentId: brandId<AgentId>({ value: story }) }),
    ...(typeof requestIndex === 'number' && Number.isInteger(requestIndex) && { requestIndex }),
    ...(folds !== null && { folds }),
  };
};

const activityAgentOf = ({ value }: PlaceParams): ActivityAgentFocus | null => {
  if (
    !isRecord(value) ||
    typeof value.agentId !== 'string' ||
    value.agentId === '' ||
    typeof value.label !== 'string'
  ) {
    return null;
  }
  return { agentId: brandId<AgentId>({ value: value.agentId }), label: value.label };
};

const focusOf = ({ value }: { readonly value: unknown }): Focus => {
  if (!isRecord(value)) {
    return EMPTY_FOCUS;
  }
  const scroll = isRecord(value.scroll)
    ? Object.fromEntries(
        Object.entries(value.scroll).filter(
          (entry): entry is [string, number] =>
            typeof entry[1] === 'number' && Number.isFinite(entry[1]),
        ),
      )
    : {};
  const returnRows = isRecord(value.returnRows)
    ? Object.fromEntries(
        Object.entries(value.returnRows).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== '',
        ),
      )
    : {};
  const runGroup = runGroupOf({ value: value.runGroup });
  const runView = runViewOf({ value: value.runView });
  const activityAgent = activityAgentOf({ value: value.activityAgent });
  return {
    drawer: isDrawer(value.drawer) ? value.drawer : null,
    scroll,
    ...(Object.keys(returnRows).length > 0 ? { returnRows } : {}),
    ...(runGroup === null ? {} : { runGroup }),
    ...(runView === null ? {} : { runView }),
    ...(activityAgent === null ? {} : { activityAgent }),
  };
};

export const parseLocation = ({ value }: { readonly value: unknown }): Location | null => {
  if (!isRecord(value)) {
    return null;
  }
  const place = placeOf({ value: value.place });
  if (place === null) {
    return null;
  }
  return {
    workspaceId: isWorkspaceId(value.workspaceId) ? value.workspaceId : null,
    place,
    studio: isStudio(value.studio) ? value.studio : null,
    focus: focusOf({ value: value.focus }),
  };
};

const parseLayout = ({
  label,
  raw,
}: {
  readonly label: string;
  readonly raw: string;
}): WindowLayout | null => {
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || !isWorkspaceId(value.workspaceId) || typeof value.at !== 'number') {
      return null;
    }
    const location = parseLocation({ value: value.location });
    if (location === null) {
      return null;
    }
    return { label, workspaceId: value.workspaceId, location, at: value.at };
  } catch {
    return null;
  }
};

const serializeWindowLayout = ({
  workspaceId,
  location,
  at,
}: Omit<WindowLayout, 'label'>): string =>
  JSON.stringify({
    workspaceId,
    location: { ...location, studio: storedStudioOf({ studio: location.studio }) },
    at,
  });

export const saveWindowLayout = async (layout: WindowLayout): Promise<void> => {
  await setSetting(
    tauriDatabase,
    `${WINDOW_LAYOUT_PREFIX}${layout.label}`,
    serializeWindowLayout(layout),
  );
};

export const forgetWindowLayout = async ({ label }: { readonly label: string }): Promise<void> => {
  await deleteSetting(tauriDatabase, `${WINDOW_LAYOUT_PREFIX}${label}`);
};

export type WindowLayoutRead = {
  readonly layouts: ReadonlyArray<WindowLayout>;
  readonly unreadLabels: ReadonlyArray<string>;
};

export const listWindowLayouts = async ({
  nowMs,
}: {
  readonly nowMs: number;
}): Promise<WindowLayoutRead> => {
  const rows = await listSettingsWithPrefix(tauriDatabase, WINDOW_LAYOUT_PREFIX);
  const layouts: Array<WindowLayout> = [];
  const unreadLabels: Array<string> = [];
  for (const row of rows) {
    const label = row.key.slice(WINDOW_LAYOUT_PREFIX.length);
    const layout = parseLayout({ label, raw: row.value });
    if (layout === null) {
      unreadLabels.push(label);
      continue;
    }
    if (nowMs - layout.at <= MAX_LAYOUT_AGE_MS) {
      layouts.push(layout);
    }
  }
  return { layouts, unreadLabels };
};
