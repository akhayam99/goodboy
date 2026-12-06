import { listStorageSessionRefs } from '@goodboy/db';
import { formatError } from '@goodboy/ui';
import {
  trashCleanup,
  type CleanupOutcome,
  type CleanupRefusal,
} from '../../../features/storage/cleanup/cleanupWire';
import { tauriDatabase } from '../../../shared/lib/db';
import { storageFolderBlockOf } from '../storage/storageFolderBlockOf';
import type { CleanupDoneEntry, CleanupFailure, CleanupFileItem, GetFn } from './types';

const REFUSAL_COPY = {
  'not-offered': 'Goodboy no longer offers it, so it stayed',
  'session-active': 'Its session is active, so it stayed',
} as const satisfies Record<CleanupRefusal, string>;

type Params = {
  readonly get: GetFn;
  readonly items: ReadonlyArray<CleanupFileItem>;
};

export type CleanFilesResult = {
  readonly done: ReadonlyArray<CleanupDoneEntry>;
  readonly failures: Readonly<Record<string, CleanupFailure>>;
};

type OutcomeParams = {
  readonly item: CleanupFileItem;
  readonly outcome: CleanupOutcome;
};

type OutcomeResult = {
  readonly done: ReadonlyArray<CleanupDoneEntry>;
  readonly failure: CleanupFailure | null;
};

type MessageParams = {
  readonly message: string;
};

const stayFailure = ({ message }: MessageParams): CleanupFailure => ({
  message,
  moved: [],
  stayed: [],
});

type PathParams = {
  readonly path: string;
};

const leafOfPath = ({ path }: PathParams): string => path.split('/').at(-1) ?? path;

const resultOfOutcome = ({ item, outcome }: OutcomeParams): OutcomeResult => {
  if (outcome.status === 'refused') {
    return { done: [], failure: stayFailure({ message: REFUSAL_COPY[outcome.reason] }) };
  }
  if (outcome.status === 'moved') {
    return {
      done: [
        {
          id: item.id,
          label: item.label,
          bytes: item.bytes,
          restore: { kind: 'files', moves: outcome.moves },
        },
      ],
      failure: null,
    };
  }
  return {
    done:
      outcome.moved.length === 0
        ? []
        : [
            {
              id: item.id,
              label: item.label,
              bytes: 0,
              restore: { kind: 'files', moves: outcome.moved },
            },
          ],
    failure: {
      message: outcome.message,
      moved: outcome.moved.map((move) => leafOfPath({ path: move.from })),
      stayed: outcome.stayed.map((path) => leafOfPath({ path })),
    },
  };
};

type StayedParams = MessageParams & {
  readonly items: ReadonlyArray<CleanupFileItem>;
};

const stayedAll = ({ items, message }: StayedParams): CleanFilesResult => ({
  done: [],
  failures: Object.fromEntries(items.map((item) => [item.id, stayFailure({ message })])),
});

export const cleanFileItems = async ({ get, items }: Params): Promise<CleanFilesResult> => {
  const blocks = await Promise.all(
    items.map(async (item) => ({
      item,
      block: (
        await Promise.all(
          item.paths.map((path) => storageFolderBlockOf({ get, path, mountId: null })),
        )
      ).find((found) => found !== null),
    })),
  );
  const free = blocks.filter((entry) => entry.block == null).map((entry) => entry.item);
  const blockedFailures = Object.fromEntries(
    blocks.flatMap((entry) =>
      entry.block == null ? [] : [[entry.item.id, stayFailure({ message: entry.block })] as const],
    ),
  );
  if (free.length === 0) {
    return { done: [], failures: blockedFailures };
  }
  try {
    const scratchSessionIds = free.flatMap((item) =>
      item.sessionId === null ? [] : [item.sessionId],
    );
    const refs = await listStorageSessionRefs({ db: tauriDatabase, sessionIds: scratchSessionIds });
    const protectedSessionIds = refs
      .filter((ref) => ref.archivedAt === null && ref.deletedAt === null)
      .map((ref) => ref.sessionId);
    const outcomes = await trashCleanup({ ids: free.map((item) => item.id), protectedSessionIds });
    const results = free.map((item) => {
      const outcome = outcomes.find((found) => found.id === item.id);
      if (outcome === undefined) {
        return {
          item,
          result: { done: [], failure: stayFailure({ message: 'Goodboy gave no answer for it' }) },
        };
      }
      return { item, result: resultOfOutcome({ item, outcome }) };
    });
    return {
      done: results.flatMap((entry) => entry.result.done),
      failures: {
        ...blockedFailures,
        ...Object.fromEntries(
          results.flatMap((entry) =>
            entry.result.failure === null ? [] : [[entry.item.id, entry.result.failure] as const],
          ),
        ),
      },
    };
  } catch (error) {
    const stayed = stayedAll({ items: free, message: formatError(error) });
    return { done: [], failures: { ...blockedFailures, ...stayed.failures } };
  }
};
