import {
  storedDeliveryOf,
  USER_ACT_KINDS,
  type PickableMount,
  type UserAct,
  type UserActKind,
} from '@goodboy/core/auto';
import {
  listAutoOutbox,
  listSessionEventsInWindow,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import type { SessionEvent, SessionEventKind } from '@goodboy/types';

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

type NameParams = {
  readonly event: SessionEvent;
  readonly mounts: ReadonlyArray<PickableMount>;
};

const nameOf = ({ event, mounts }: NameParams): string | null => {
  const payload = event.payload;
  const mount = mounts.find((candidate) => candidate.id === payload?.mountId);
  if (mount?.mountName != null) {
    return mount.mountName;
  }
  if (payload?.projectName != null) {
    return payload.projectName;
  }
  const slug = payload?.repository?.split('/').at(-1);
  return slug === undefined || slug === '' ? null : slug;
};

type KindParams = {
  readonly kind: SessionEventKind;
};

const actKindOf = ({ kind }: KindParams): UserActKind | null =>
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
  const events = await listSessionEventsInWindow({
    db,
    sessionId: tree.sessionId,
    kinds: USER_ACT_KINDS,
    afterMs: await baselineOf({ db, tree }),
    untilMs,
  });
  return events.flatMap((event): ReadonlyArray<UserAct> => {
    const kind = actKindOf({ kind: event.kind });
    if (kind === null) {
      return [];
    }
    return [{ kind, name: nameOf({ event, mounts }), number: event.payload?.number ?? null }];
  });
};
