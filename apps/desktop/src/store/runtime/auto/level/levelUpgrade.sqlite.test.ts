import { describe, expect, it } from 'vitest';
import {
  LEAD_PERMISSION_KEYS,
  LEAD_PERMISSION_VALUES,
  toolModeOfLevel,
  type LeadPermissionKey,
  type LeadPermissionRows,
} from '@goodboy/core/auto';
import { getSessionById, type Database } from '@goodboy/db';
import { migrate, migrations } from '@goodboy/db/migrations';
import { makeMigratedTestDatabase } from '@goodboy/db/test-helpers';
import {
  brandId,
  type AutoTreeId,
  type ClaudePermissionMode,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { readAutoLevel } from './readAutoLevel';
import { readLeadPermissions } from './readLeadPermissions';
import { readSessionToolMode } from './readSessionToolMode';

type OldLevel = 'step' | 'plan' | 'run';

type OldRows = Readonly<Record<string, string>>;

type Mix = Readonly<{
  workspaceMode: ClaudePermissionMode;
  sessionMode: ClaudePermissionMode;
  defaultLevel: string | null;
  sessionLevel: string | null;
  defaultRows: OldRows;
  treeRows: OldRows | null;
  isApprovalOff: boolean;
}>;

type Grants = Readonly<{
  rows: Readonly<Record<LeadPermissionKey, number>>;
  toolMode: number;
}>;

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION = brandId<SessionId>({ value: 'session-payments-api' });
const TREE = brandId<AutoTreeId>({ value: 'tree-payments-api' });

const MODES: ReadonlyArray<ClaudePermissionMode> = [
  'plan',
  'default',
  'dontAsk',
  'acceptEdits',
  'bypassPermissions',
];

const STORED_LEVELS: ReadonlyArray<string | null> = [null, 'step', 'plan', 'run', 'later'];

const OLD_ROW_KEYS: ReadonlyArray<LeadPermissionKey> = LEAD_PERMISSION_KEYS.filter(
  (key) => key !== 'forcePush',
);

const OLD_PRESETS: Readonly<Record<OldLevel, OldRows>> = {
  step: {
    approvePlan: 'ask',
    startReaders: 'ask',
    startWriters: 'ask',
    push: 'whenChecksPass',
    pullRequest: 'allow',
    dependencies: 'allow',
    protectedFiles: 'allow',
    addProject: 'ask',
    closeWork: 'you',
  },
  plan: {
    approvePlan: 'ask',
    startReaders: 'free',
    startWriters: 'afterPlan',
    push: 'whenChecksPass',
    pullRequest: 'allow',
    dependencies: 'allow',
    protectedFiles: 'allow',
    addProject: 'whenAllowed',
    closeWork: 'you',
  },
  run: {
    approvePlan: 'skip',
    startReaders: 'free',
    startWriters: 'free',
    push: 'whenChecksPass',
    pullRequest: 'allow',
    dependencies: 'allow',
    protectedFiles: 'allow',
    addProject: 'allow',
    closeWork: 'you',
  },
};

type RankParams = {
  readonly key: LeadPermissionKey;
  readonly value: string;
};

const rankOf = ({ key, value }: RankParams): number => {
  const values: ReadonlyArray<string> = LEAD_PERMISSION_VALUES[key];
  return values.indexOf(value);
};

type ModeParams = {
  readonly mode: ClaudePermissionMode;
};

const modeRankOf = ({ mode }: ModeParams): number => {
  if (mode === 'bypassPermissions') {
    return 2;
  }
  return mode === 'acceptEdits' ? 1 : 0;
};

type LevelParams = {
  readonly value: string | null;
};

const oldLevelOf = ({ value }: LevelParams): OldLevel | null =>
  value === 'step' || value === 'plan' || value === 'run' ? value : null;

type StoredRowParams = {
  readonly rows: OldRows;
  readonly key: LeadPermissionKey;
};

const storedRowOf = ({ rows, key }: StoredRowParams): string | undefined => {
  const value = rows[key];
  const values: ReadonlyArray<string> = LEAD_PERMISSION_VALUES[key];
  return value !== undefined && values.includes(value) ? value : undefined;
};

type OldTargetParams = {
  readonly mix: Mix;
  readonly isSession: boolean;
};

type KeyParams = {
  readonly key: LeadPermissionKey;
};

type Resolved = Readonly<{
  value: string;
  isLevel: boolean;
  isSetting: boolean;
}>;

const grantsShape = (): Record<LeadPermissionKey, number> => ({
  approvePlan: 0,
  startReaders: 0,
  startWriters: 0,
  push: 0,
  forcePush: 0,
  pullRequest: 0,
  dependencies: 0,
  protectedFiles: 0,
  addProject: 0,
  closeWork: 0,
});

type WritersParams = {
  readonly approvePlan: Resolved;
  readonly writers: Resolved;
};

const oldWritersOf = ({ approvePlan, writers }: WritersParams): string => {
  if (writers.value !== 'afterPlan' || approvePlan.value !== 'skip') {
    return writers.value;
  }
  return approvePlan.isSetting && writers.isLevel ? 'free' : 'ask';
};

const oldGrantsOf = ({ mix, isSession }: OldTargetParams): Grants => {
  const level =
    (isSession ? oldLevelOf({ value: mix.sessionLevel }) : null) ??
    oldLevelOf({ value: mix.defaultLevel }) ??
    'plan';
  const leadRows = isSession ? (mix.treeRows ?? {}) : {};
  const resolve = ({ key }: KeyParams): Resolved => {
    const stored =
      storedRowOf({ rows: leadRows, key }) ?? storedRowOf({ rows: mix.defaultRows, key });
    if (stored !== undefined) {
      return { value: stored, isLevel: false, isSetting: false };
    }
    if (key === 'approvePlan' && mix.isApprovalOff) {
      return { value: 'skip', isLevel: false, isSetting: true };
    }
    return { value: OLD_PRESETS[level][key] ?? 'ask', isLevel: true, isSetting: false };
  };
  const writers = oldWritersOf({
    approvePlan: resolve({ key: 'approvePlan' }),
    writers: resolve({ key: 'startWriters' }),
  });
  const rows = grantsShape();
  for (const key of OLD_ROW_KEYS) {
    const value = key === 'startWriters' ? writers : resolve({ key }).value;
    rows[key] = rankOf({ key, value });
  }
  rows.forcePush = rows.push;
  const mode = isSession ? mix.sessionMode : mix.workspaceMode;
  return { rows, toolMode: modeRankOf({ mode }) };
};

type NewRowsParams = {
  readonly rows: LeadPermissionRows;
};

const newRanksOf = ({ rows }: NewRowsParams): Record<LeadPermissionKey, number> => ({
  approvePlan: rankOf({ key: 'approvePlan', value: rows.approvePlan }),
  startReaders: rankOf({ key: 'startReaders', value: rows.startReaders }),
  startWriters: rankOf({ key: 'startWriters', value: rows.startWriters }),
  push: rankOf({ key: 'push', value: rows.push }),
  forcePush: rankOf({ key: 'forcePush', value: rows.forcePush }),
  pullRequest: rankOf({ key: 'pullRequest', value: rows.pullRequest }),
  dependencies: rankOf({ key: 'dependencies', value: rows.dependencies }),
  protectedFiles: rankOf({ key: 'protectedFiles', value: rows.protectedFiles }),
  addProject: rankOf({ key: 'addProject', value: rows.addProject }),
  closeWork: rankOf({ key: 'closeWork', value: rows.closeWork }),
});

type SeedParams = {
  readonly mix: Mix;
};

const seededDb = async ({ mix }: SeedParams): Promise<Database> => {
  const db = await makeMigratedTestDatabase({ throughVersion: 250 });
  await db.execute(
    'INSERT INTO workspaces (id, name, slug, default_permission_mode, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)',
    [WORKSPACE, 'Harborline', 'harborline', mix.workspaceMode],
  );
  await db.execute(
    'INSERT INTO sessions (id, workspace_id, goal, state_kind, permission_mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 1)',
    [SESSION, WORKSPACE, 'ship payments-api', 'idle', mix.sessionMode],
  );
  const level = {
    ...(mix.defaultLevel === null ? {} : { defaultLevel: mix.defaultLevel }),
    sessions: mix.sessionLevel === null ? {} : { [SESSION]: mix.sessionLevel },
  };
  await db.execute(
    'INSERT INTO workspace_values (workspace_id, key, value, updated_at) VALUES (?, ?, ?, 1), (?, ?, ?, 1)',
    [
      WORKSPACE,
      'auto.level',
      JSON.stringify(level),
      WORKSPACE,
      'auto.permissions',
      JSON.stringify(mix.defaultRows),
    ],
  );
  await db.execute('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, 1)', [
    'agents.autoPlanApproval',
    mix.isApprovalOff ? 'false' : 'true',
  ]);
  if (mix.treeRows !== null) {
    await db.execute(
      'INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 0, ?, ?)',
      ['agent-lead', SESSION, 'Lead', 'pending'],
    );
    await db.execute(
      'INSERT INTO auto_trees (id, root_agent_id, session_id, permissions, hard_deadline_at, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1, 1)',
      [TREE, 'agent-lead', SESSION, JSON.stringify(mix.treeRows)],
    );
  }
  await migrate(db, migrations);
  return db;
};

type NewTargetParams = {
  readonly db: Database;
  readonly mix: Mix;
};

const newSessionGrantsOf = async ({ db, mix }: NewTargetParams): Promise<Grants> => {
  const permissions = await readLeadPermissions({
    db,
    target: mix.treeRows === null ? { sessionId: SESSION } : { treeId: TREE },
  });
  const session = await getSessionById(db, SESSION);
  if (session === null) {
    throw new Error('session missing');
  }
  const mode = await readSessionToolMode({ db, session });
  const level = await readAutoLevel({ db, target: { sessionId: SESSION } });
  const toolMode = Math.max(modeRankOf({ mode }), modeRankOf({ mode: toolModeOfLevel({ level }) }));
  return { rows: newRanksOf({ rows: permissions.rows }), toolMode };
};

const newWorkspaceGrantsOf = async ({ db }: NewTargetParams): Promise<Grants> => {
  const permissions = await readLeadPermissions({ db, target: { workspaceId: WORKSPACE } });
  const level = await readAutoLevel({ db, target: { workspaceId: WORKSPACE } });
  return {
    rows: newRanksOf({ rows: permissions.rows }),
    toolMode: modeRankOf({ mode: toolModeOfLevel({ level }) }),
  };
};

type CompareParams = {
  readonly before: Grants;
  readonly after: Grants;
};

const gainsOf = ({ before, after }: CompareParams): ReadonlyArray<string> => [
  ...LEAD_PERMISSION_KEYS.filter((key) => after.rows[key] > before.rows[key]),
  ...(after.toolMode > before.toolMode ? ['toolMode'] : []),
];

type RandomParams = {
  readonly seed: number;
};

const randomOf = ({ seed }: RandomParams) => {
  let state = seed;
  return (): number => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
};

type PickParams<T> = {
  readonly next: () => number;
  readonly from: ReadonlyArray<T>;
};

const pick = <T>({ next, from }: PickParams<T>): T => {
  const value = from[Math.floor(next() * from.length)];
  if (value === undefined) {
    throw new Error('empty choice');
  }
  return value;
};

type RowsParams = {
  readonly next: () => number;
};

const rowsOf = ({ next }: RowsParams): OldRows =>
  Object.fromEntries(
    OLD_ROW_KEYS.flatMap((key) => {
      if (next() < 0.6) {
        return [];
      }
      const values: ReadonlyArray<string> = [...LEAD_PERMISSION_VALUES[key], 'maybe'];
      return [[key, pick({ next, from: values })]];
    }),
  );

const sampledMixes = (): ReadonlyArray<Mix> => {
  const next = randomOf({ seed: 251 });
  return Array.from({ length: 160 }, () => ({
    workspaceMode: pick({ next, from: MODES }),
    sessionMode: pick({ next, from: MODES }),
    defaultLevel: pick({ next, from: STORED_LEVELS }),
    sessionLevel: pick({ next, from: STORED_LEVELS }),
    defaultRows: rowsOf({ next }),
    treeRows: next() < 0.25 ? null : rowsOf({ next }),
    isApprovalOff: next() < 0.3,
  }));
};

const singleRowMixes = (): ReadonlyArray<Mix> =>
  OLD_ROW_KEYS.flatMap((key) =>
    LEAD_PERMISSION_VALUES[key].flatMap((value) =>
      STORED_LEVELS.map((level) => ({
        workspaceMode: 'bypassPermissions',
        sessionMode: 'bypassPermissions',
        defaultLevel: level,
        sessionLevel: null,
        defaultRows: {},
        treeRows: { [key]: value },
        isApprovalOff: false,
      })),
    ),
  );

type Gain = Readonly<{ mix: Mix; target: string; gained: ReadonlyArray<string> }>;

type GainsParams = {
  readonly mixes: ReadonlyArray<Mix>;
};

const gainsAcross = async ({ mixes }: GainsParams): Promise<ReadonlyArray<Gain>> => {
  const gains: Array<Gain> = [];
  for (const mix of mixes) {
    const db = await seededDb({ mix });
    const session = gainsOf({
      before: oldGrantsOf({ mix, isSession: true }),
      after: await newSessionGrantsOf({ db, mix }),
    });
    const workspace = gainsOf({
      before: oldGrantsOf({ mix, isSession: false }),
      after: await newWorkspaceGrantsOf({ db, mix }),
    });
    if (session.length > 0) {
      gains.push({ mix, target: 'session', gained: session });
    }
    if (workspace.length > 0) {
      gains.push({ mix, target: 'workspace', gained: workspace });
    }
  }
  return gains;
};

const MIXES_PER_TEST = 40;

const ALL_MIXES: ReadonlyArray<Mix> = [...singleRowMixes(), ...sampledMixes()];

const MIX_GROUPS = Array.from(
  { length: Math.ceil(ALL_MIXES.length / MIXES_PER_TEST) },
  (_, index) => ({
    group: index + 1,
    mixes: ALL_MIXES.slice(index * MIXES_PER_TEST, (index + 1) * MIXES_PER_TEST),
  }),
);

describe('the upgrade to five levels', () => {
  it.each(MIX_GROUPS)(
    'never grants a Lead, a session or a new run anything its stored setting did not, group $group',
    async ({ mixes }) => {
      expect(await gainsAcross({ mixes })).toEqual([]);
    },
  );

  it('force pushes its own branch on its own only where a push never asked', async () => {
    const mix: Mix = {
      workspaceMode: 'bypassPermissions',
      sessionMode: 'bypassPermissions',
      defaultLevel: 'run',
      sessionLevel: null,
      defaultRows: { push: 'ask' },
      treeRows: null,
      isApprovalOff: false,
    };
    const asked = await newWorkspaceGrantsOf({ db: await seededDb({ mix }), mix });
    const free = { ...mix, defaultRows: {} };
    const unasked = await newWorkspaceGrantsOf({ db: await seededDb({ mix: free }), mix: free });

    expect(asked.rows.forcePush).toBe(0);
    expect(unasked.rows.forcePush).toBe(1);
  });

  it('keeps the shipped default at 3 and a Lead that ran on its own at 3, never 4', async () => {
    const base: Mix = {
      workspaceMode: 'bypassPermissions',
      sessionMode: 'bypassPermissions',
      defaultLevel: null,
      sessionLevel: null,
      defaultRows: {},
      treeRows: {},
      isApprovalOff: false,
    };
    const today = await seededDb({ mix: base });
    const ranOnItsOwn = await seededDb({ mix: { ...base, sessionLevel: 'run' } });

    expect(await readAutoLevel({ db: today, target: { sessionId: SESSION } })).toBe(3);
    expect(await readAutoLevel({ db: ranOnItsOwn, target: { sessionId: SESSION } })).toBe(3);
  });
});
