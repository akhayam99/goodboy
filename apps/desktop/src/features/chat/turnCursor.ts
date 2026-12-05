import type { AgentTurnSpan, MountId, ProviderId, ProviderRunId } from '@goodboy/types';
import { STORAGE_PREFIXES, persistedPref } from '../../shared/lib/storage-keys';

export type TurnOwner = Omit<
  AgentTurnSpan,
  'runId' | 'provider' | 'endedAt' | 'endReason' | 'touchedMountIds'
> & {
  readonly provider: ProviderId;
  readonly workingDir: string;
  readonly mountId: MountId | null;
};

export type TurnCursor = {
  readonly seq: number;
  readonly index: number;
  readonly owner: TurnOwner | null;
};

type RunParams = {
  readonly runId: ProviderRunId;
};

type WriteParams = RunParams & {
  readonly cursor: TurnCursor;
};

const keyFor = ({ runId }: RunParams): string => `${STORAGE_PREFIXES.turnCursor}${runId}`;

const isCursor = (value: unknown): value is TurnCursor => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return typeof candidate.seq === 'number' && typeof candidate.index === 'number';
};

type OwnerShape = {
  readonly route?: unknown;
};

type CursorParams = {
  readonly cursor: TurnCursor;
};

const withRoute = ({ cursor }: CursorParams): TurnCursor => {
  if (cursor.owner === null) {
    return cursor;
  }
  const stored: OwnerShape = cursor.owner;
  return {
    ...cursor,
    owner: { ...cursor.owner, route: typeof stored.route === 'string' ? stored.route : null },
  };
};

const cursorPref = ({ runId }: RunParams) =>
  persistedPref<TurnCursor | null>({
    key: keyFor({ runId }),
    area: 'session',
    fallback: null,
    parse: (raw) => {
      const parsed: unknown = JSON.parse(raw);
      return isCursor(parsed) ? withRoute({ cursor: parsed }) : undefined;
    },
  });

export const readTurnCursor = ({ runId }: RunParams): TurnCursor | null =>
  cursorPref({ runId }).read();

export const writeTurnCursor = ({ runId, cursor }: WriteParams): void =>
  cursorPref({ runId }).write(cursor);

export const clearTurnCursor = ({ runId }: RunParams): void => cursorPref({ runId }).clear();

export const listTurnCursorRunIds = (): ReadonlyArray<string> => {
  try {
    const prefix = STORAGE_PREFIXES.turnCursor;
    const runIds: string[] = [];
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index);
      if (key !== null && key.startsWith(prefix)) {
        runIds.push(key.slice(prefix.length));
      }
    }
    return runIds;
  } catch {
    return [];
  }
};
