import {
  OVERRIDE_COLUMNS,
  type ClaudePermissionMode,
  type OverrideSettings,
  type WorkspaceId,
  type WorkspaceProfile,
} from '@goodboy/types';
import type { Database, Statement } from '../client';
import { setSettingStatement, type SettingWrite } from './settings';
import { workspaceProfileStatement } from './workspace';

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly overrides: Partial<OverrideSettings>;
  readonly profile: WorkspaceProfile | null;
  readonly permissionMode: ClaudePermissionMode | null;
  readonly settings: ReadonlyArray<SettingWrite>;
};

type ColumnWrite = {
  readonly column: string;
  readonly value: string | number | null;
};

type ValueParams = {
  readonly value: OverrideSettings[keyof OverrideSettings] | undefined;
};

const columnValueOf = ({ value }: ValueParams): string | number | null => {
  if (value == null) {
    return null;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return typeof value === 'string' ? value : JSON.stringify(value);
};

type KeyParams = {
  readonly key: string;
};

const columnOf = ({ key }: KeyParams): string => {
  const column = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
  if (!OVERRIDE_COLUMNS.some((known) => known === column)) {
    throw new Error(`${key} is not a workspace setting`);
  }
  return column;
};

export const writeWorkspaceSettings = async ({
  db,
  workspaceId,
  overrides,
  profile,
  permissionMode,
  settings,
}: Params): Promise<void> => {
  const columns: ReadonlyArray<ColumnWrite> = [
    ...Object.entries(overrides).map(([key, value]) => ({
      column: columnOf({ key }),
      value: columnValueOf({ value }),
    })),
    ...(permissionMode === null
      ? []
      : [{ column: 'default_permission_mode', value: permissionMode }]),
    { column: 'updated_at', value: Date.now() },
  ];
  const statements: ReadonlyArray<Statement> = [
    {
      sql: `UPDATE workspaces SET ${columns.map(({ column }) => `${column} = ?`).join(', ')} WHERE id = ?`,
      params: [...columns.map(({ value }) => value), workspaceId],
      abortWhen: 'noChanges',
      abortCode: 'no_such_workspace',
    },
    ...(profile === null ? [] : [workspaceProfileStatement({ workspaceId, profile })]),
    ...settings.map(setSettingStatement),
  ];
  const outcome = await db.transaction({ statements });
  if (outcome.status === 'aborted') {
    throw new Error("The workspace isn't here any more, so nothing was saved.");
  }
};
