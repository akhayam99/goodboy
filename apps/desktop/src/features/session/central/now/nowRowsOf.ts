import type { Work } from '../../../live-state/workOf';
import type { LiveGroupModel } from './liveGroupsOf';

export const NOW_LIMIT = 3;

export type NowRow = Readonly<{
  agentId: string;
  who: string;
  place: string | null;
  phrase: string;
  startedAt: number | null;
}>;

export type NowWait = Readonly<{
  agentId: string;
  who: string;
  text: string;
  since: number | null;
}>;

export type NowWriterWait = Readonly<{
  agentId: string;
  path: string;
  blockedBy: string | null;
  since: number | null;
}>;

export type NowModel = Readonly<{
  rows: ReadonlyArray<NowRow>;
  waits: ReadonlyArray<NowWait>;
}>;

type Params = {
  readonly groups: ReadonlyArray<LiveGroupModel>;
  readonly work: ReadonlyArray<Work>;
  readonly writerWaits: ReadonlyArray<NowWriterWait>;
  readonly nounById: ReadonlyMap<string, string>;
};

type Member = Readonly<{
  agentId: string;
  who: string;
}>;

type Family = Readonly<{
  id: string;
  root: Member | null;
  children: ReadonlyArray<Member>;
}>;

type GroupParams = {
  readonly group: LiveGroupModel;
};

const LEAD = 'Lead';

const WORKING = 'Working';

const nowFamilyOf = ({ group }: GroupParams): Family => {
  switch (group.kind) {
    case 'auto':
      return {
        id: group.id,
        root: { agentId: group.group.rootAgentId, who: LEAD },
        children: group.children.map((child) => ({ agentId: child.agentId, who: child.noun })),
      };
    case 'agent':
      return {
        id: group.id,
        root: { agentId: group.entry.agent.id, who: group.title },
        children: group.children.map((child) => ({ agentId: child.agentId, who: child.title })),
      };
    default: {
      const exhaustive: never = group;
      return exhaustive;
    }
  }
};

type RowParams = {
  readonly member: Member;
  readonly work: Work;
};

const nowRowOf = ({ member, work }: RowParams): NowRow => ({
  agentId: member.agentId,
  who: member.who,
  place: work.place.kind === 'project' ? work.place.name : null,
  phrase: work.phrase,
  startedAt: work.startedAt,
});

type WaitParams = {
  readonly wait: NowWriterWait;
  readonly nounById: ReadonlyMap<string, string>;
};

const writerWaitOf = ({ wait, nounById }: WaitParams): NowWait => {
  const who = nounById.get(wait.agentId) ?? 'An agent';
  const holder = wait.blockedBy === null ? undefined : nounById.get(wait.blockedBy);
  const held = holder === undefined ? '' : `, held by the ${holder}`;
  return {
    agentId: wait.agentId,
    who,
    text: `waits on ${wait.path}${held}`,
    since: wait.since,
  };
};

export const nowRowsOf = ({ groups, work, writerWaits, nounById }: Params): NowModel => {
  const waiting = new Set(writerWaits.map((wait) => wait.agentId));
  const workByAgent = new Map(
    work.flatMap((entry) =>
      entry.agentId === null || waiting.has(entry.agentId) ? [] : [[entry.agentId, entry] as const],
    ),
  );
  const placed = new Set<string>(waiting);
  const rows: Array<NowRow> = [];
  for (const group of groups) {
    const family = nowFamilyOf({ group });
    const before = rows.length;
    const rootWork = family.root === null ? undefined : workByAgent.get(family.root.agentId);
    if (family.root !== null && rootWork !== undefined) {
      rows.push(nowRowOf({ member: family.root, work: rootWork }));
      placed.add(family.root.agentId);
    }
    for (const child of family.children) {
      const childWork = workByAgent.get(child.agentId);
      if (childWork === undefined) {
        continue;
      }
      if (placed.has(child.agentId)) {
        continue;
      }
      rows.push(nowRowOf({ member: child, work: childWork }));
      placed.add(child.agentId);
    }
    const isTold =
      rows.length > before ||
      family.root === null ||
      placed.has(family.root.agentId) ||
      family.children.some((child) => placed.has(child.agentId));
    if (group.state === 'working' && !isTold && family.root !== null) {
      rows.push({
        agentId: family.root.agentId,
        who: family.root.who,
        place: null,
        phrase: WORKING,
        startedAt: group.startedAt > 0 ? group.startedAt : null,
      });
      placed.add(family.root.agentId);
    }
  }
  for (const entry of work) {
    if (entry.agentId === null || placed.has(entry.agentId)) {
      continue;
    }
    rows.push(
      nowRowOf({
        member: { agentId: entry.agentId, who: nounById.get(entry.agentId) ?? 'An agent' },
        work: entry,
      }),
    );
  }
  return { rows, waits: writerWaits.map((wait) => writerWaitOf({ wait, nounById })) };
};
