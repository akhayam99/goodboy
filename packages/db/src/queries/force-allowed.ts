import type { SessionId, WorkspaceId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import type { Database } from '../client';
import { isJsonArray, parseJsonColumn } from '../shared/parseJsonColumn';
import {
  getWorkspaceValue,
  insertWorkspaceValueIfAbsent,
  replaceWorkspaceValueIfUnchanged,
} from './entity-value';

const FORCE_ALLOWED_KEY = 'push.forceAllowed';
const FORCE_ALLOWED_CAP = 200;
const WRITE_TRIES = 4;

const DEFAULT_BRANCH_NAMES: ReadonlySet<string> = new Set(['main', 'master', 'trunk']);

export type ForceAllowed = Readonly<{
  sessionId: string;
  projectId: string;
  branch: string;
  allowedAt: number;
}>;

type ParseParams = {
  readonly raw: string | null;
};

type EntriesParams = {
  readonly entries: ReadonlyArray<ForceAllowed>;
  readonly sessionId: string;
  readonly projectId: string;
  readonly branch: string;
};

type RefusedParams = {
  readonly branch: string;
  readonly base: string | null;
};

type ReadParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

type RememberParams = ReadParams & {
  readonly entry: ForceAllowed;
  readonly base: string | null;
};

type ForgetParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

type ChangeFnParams = {
  readonly entries: ReadonlyArray<ForceAllowed>;
};

type ChangeParams = ReadParams & {
  readonly change: (params: ChangeFnParams) => ReadonlyArray<ForceAllowed>;
};

type TriesParams = ChangeParams & {
  readonly tries: number;
};

type SessionWorkspaceRow = {
  readonly workspace_id: WorkspaceId;
};

type ValueParams = {
  readonly value: unknown;
};

const parsedEntryOf = ({ value }: ValueParams): ForceAllowed | null => {
  if (
    !isRecord(value) ||
    typeof value['sessionId'] !== 'string' ||
    typeof value['projectId'] !== 'string' ||
    typeof value['branch'] !== 'string' ||
    typeof value['allowedAt'] !== 'number'
  ) {
    return null;
  }
  return {
    sessionId: value['sessionId'],
    projectId: value['projectId'],
    branch: value['branch'],
    allowedAt: value['allowedAt'],
  };
};

export const parseForceAllowed = ({ raw }: ParseParams): ReadonlyArray<ForceAllowed> =>
  parseJsonColumn({ value: raw, isValid: isJsonArray, fallback: [] }).flatMap((value: unknown) => {
    const entry = parsedEntryOf({ value });
    return entry === null ? [] : [entry];
  });

export const isForceAllowedIn = ({
  entries,
  sessionId,
  projectId,
  branch,
}: EntriesParams): boolean =>
  entries.some(
    (entry) =>
      entry.sessionId === sessionId && entry.projectId === projectId && entry.branch === branch,
  );

export const isForceMemoryRefusedFor = ({ branch, base }: RefusedParams): boolean =>
  branch === base || DEFAULT_BRANCH_NAMES.has(branch);

export const readForceAllowed = async ({
  db,
  workspaceId,
}: ReadParams): Promise<ReadonlyArray<ForceAllowed>> =>
  parseForceAllowed({ raw: await getWorkspaceValue({ db, workspaceId, key: FORCE_ALLOWED_KEY }) });

const writeOnce = async ({ db, workspaceId, change }: ChangeParams): Promise<boolean> => {
  const raw = await getWorkspaceValue({ db, workspaceId, key: FORCE_ALLOWED_KEY });
  const value = JSON.stringify(change({ entries: parseForceAllowed({ raw }) }));
  if (raw === null) {
    return insertWorkspaceValueIfAbsent({ db, workspaceId, key: FORCE_ALLOWED_KEY, value });
  }
  return replaceWorkspaceValueIfUnchanged({
    db,
    workspaceId,
    key: FORCE_ALLOWED_KEY,
    expected: raw,
    value,
  });
};

const writeChange = async ({ tries, ...params }: TriesParams): Promise<void> => {
  if (tries === 0) {
    throw new Error('The force push answer could not be saved because it kept changing');
  }
  if (await writeOnce(params)) {
    return;
  }
  await writeChange({ ...params, tries: tries - 1 });
};

export const rememberForceAllowed = async ({
  db,
  workspaceId,
  entry,
  base,
}: RememberParams): Promise<boolean> => {
  if (isForceMemoryRefusedFor({ branch: entry.branch, base })) {
    return false;
  }
  await writeChange({
    tries: WRITE_TRIES,
    db,
    workspaceId,
    change: ({ entries }) =>
      [
        ...entries.filter(
          (known) =>
            known.sessionId !== entry.sessionId ||
            known.projectId !== entry.projectId ||
            known.branch !== entry.branch,
        ),
        entry,
      ].slice(-FORCE_ALLOWED_CAP),
  });
  return true;
};

export const forgetForceAllowedOfSession = async ({
  db,
  sessionId,
}: ForgetParams): Promise<void> => {
  const rows = await db.select<SessionWorkspaceRow>(
    'SELECT workspace_id FROM sessions WHERE id = ?',
    [sessionId],
  );
  const workspaceId = rows[0]?.workspace_id;
  if (workspaceId === undefined) {
    return;
  }
  const entries = await readForceAllowed({ db, workspaceId });
  if (!entries.some((entry) => entry.sessionId === sessionId)) {
    return;
  }
  await writeChange({
    tries: WRITE_TRIES,
    db,
    workspaceId,
    change: ({ entries: known }) => known.filter((entry) => entry.sessionId !== sessionId),
  });
};
