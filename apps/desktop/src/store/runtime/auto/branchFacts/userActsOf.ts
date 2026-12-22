import { storedDeliveryOf, type PickableMount } from '@goodboy/core/auto';
import { USER_ACT_KINDS, type UserAct } from '@goodboy/core/auto/user-acts';
import { listAutoOutbox, type AutoTree, type Database } from '@goodboy/db';

type EventRow = {
  readonly kind: string;
  readonly payload_json: string | null;
};

type Payload = Readonly<Record<string, unknown>>;

type BaselineParams = {
  readonly db: Database;
  readonly tree: AutoTree;
};

const baselineOf = async ({ db, tree }: BaselineParams): Promise<number> => {
  const accepted = await listAutoOutbox({ db, treeId: tree.id, states: ['accepted'] });
  const marks = accepted.flatMap((row) => {
    const at = storedDeliveryOf({ value: row.payload })?.at;
    return at === undefined ? [] : [at];
  });
  return marks.length === 0 ? tree.createdAt : Math.max(...marks);
};

type RawParams = {
  readonly raw: string | null;
};

const payloadOf = ({ raw }: RawParams): Payload => {
  if (raw === null) {
    return {};
  }
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === 'object' && value !== null
      ? Object.fromEntries(Object.entries(value))
      : {};
  } catch {
    return {};
  }
};

type NameParams = {
  readonly payload: Payload;
  readonly mounts: ReadonlyArray<PickableMount>;
};

const actNameOf = ({ payload, mounts }: NameParams): string | null => {
  const mount = mounts.find((candidate) => candidate.id === payload['mountId']);
  if (mount?.mountName != null) {
    return mount.mountName;
  }
  if (typeof payload['projectName'] === 'string') {
    return payload['projectName'];
  }
  const slug =
    typeof payload['repository'] === 'string' ? payload['repository'].split('/').at(-1) : '';
  return slug === undefined || slug === '' ? null : slug;
};

type KindParams = {
  readonly kind: string;
};

const actKindOf = ({ kind }: KindParams): UserAct['kind'] | null =>
  USER_ACT_KINDS.find((candidate) => candidate === kind) ?? null;

type ActsParams = {
  readonly db: Database;
  readonly tree: AutoTree;
  readonly mounts: ReadonlyArray<PickableMount>;
  readonly untilMs: number;
};

export const userActsOf = async ({
  db,
  tree,
  mounts,
  untilMs,
}: ActsParams): Promise<ReadonlyArray<UserAct>> => {
  const afterMs = await baselineOf({ db, tree });
  const marks = USER_ACT_KINDS.map(() => '?').join(', ');
  const rows = await db.select<EventRow>(
    `SELECT kind, payload_json FROM session_events
      WHERE session_id = ? AND kind IN (${marks}) AND created_at > ? AND created_at <= ?
      ORDER BY created_at ASC, id ASC`,
    [tree.sessionId, ...USER_ACT_KINDS, afterMs, untilMs],
  );
  return rows.flatMap((row): ReadonlyArray<UserAct> => {
    const kind = actKindOf({ kind: row.kind });
    if (kind === null) {
      return [];
    }
    const payload = payloadOf({ raw: row.payload_json });
    if (payload['isByLead'] === true) {
      return [];
    }
    return [
      {
        kind,
        name: actNameOf({ payload, mounts }),
        number: typeof payload['number'] === 'number' ? payload['number'] : null,
      },
    ];
  });
};
