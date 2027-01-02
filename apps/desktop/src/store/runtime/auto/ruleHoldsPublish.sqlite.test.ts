import { describe, expect, it, vi } from 'vitest';
import { publishOfResult, pullRequestOfResult, type AutoLevel } from '@goodboy/core/auto';
import { listAutoDelegations, setWorkspaceValue } from '@goodboy/db';
import { rememberForceAllowed } from '@goodboy/db/force-allowed';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import {
  brandId,
  type PermissionRuleScope,
  type ProjectId,
  type WorkspaceId,
} from '@goodboy/types';
import { askBarsOf } from '../../../features/auto/chat/askBarOf';
import { publishRowsOf } from '../../../features/auto/chat/publishRowsOf';
import { readAutoTreeViews } from '../../slices/auto-view/readAutoTreeViews';
import { createAskAnswerer } from './asks/createAskAnswerer';
import { leadAsksOf } from './asks/leadAsksOf';
import { writeAutoLevel } from './level/writeAutoLevel';
import { LEDGER_MOUNT } from './testing/fakePorts';
import { END, START } from './testing/publishWorld';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const PROJECT = brandId<ProjectId>({ value: 'project-ledger-core' });
const BRANCH = 'ak/ledger-export';
const PATH = LEDGER_MOUNT.worktreePath ?? '';
const FORBIDS = 'A permission rule forbids "git push"';

type Rule = Readonly<{
  text: string;
  decision?: 'allow' | 'deny' | 'ask';
  scope?: PermissionRuleScope;
  workspaceId?: string;
  projectId?: string;
}>;

type RuleParams = {
  readonly world: RuntimeWorld;
  readonly rule: Rule;
};

const saveRule = async ({ world, rule }: RuleParams): Promise<void> => {
  const { text, decision = 'deny', scope = 'workspace' } = rule;
  await world.state.world.db.execute(
    `INSERT INTO permission_rules
       (id, scope, workspace_id, project_id, session_id, pattern_tool, pattern_args_matcher, decision, priority, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'Bash', ?, ?, 0, '2027-01-01T08:00:00.000Z', '2027-01-01T08:00:00.000Z')`,
    [
      `rule-${scope}-${decision}-${text}`,
      scope,
      scope === 'workspace' ? (rule.workspaceId ?? WORKSPACE) : null,
      scope === 'project' ? (rule.projectId ?? LEDGER_MOUNT.projectId) : null,
      scope === 'session' ? AUTO_SEED_SESSION : null,
      text,
      decision,
    ],
  );
};

type WorldParams = {
  readonly level?: AutoLevel;
  readonly rules?: ReadonlyArray<Rule>;
  readonly merging?: 'green' | 'never';
};

const worldOf = async ({ level = 3, rules = [], merging }: WorldParams = {}) => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  const { db } = world.state.world;
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(PATH, [START, END]);
  await writeAutoLevel({ db, target: { sessionId: AUTO_SEED_SESSION }, level });
  await setWorkspaceValue({ db, workspaceId: WORKSPACE, key: 'reach.pullRequest', value: '1' });
  if (merging !== undefined) {
    await setWorkspaceValue({
      db,
      workspaceId: WORKSPACE,
      key: 'reach.merging',
      value: JSON.stringify({ merging, method: 'squash' }),
    });
  }
  await db.execute('PRAGMA foreign_keys = OFF', []);
  for (const rule of rules) {
    await saveRule({ world, rule });
  }
  await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
  return world;
};

type ChildParams = {
  readonly world: RuntimeWorld;
  readonly role?: 'implementer' | 'scribe';
  readonly index?: number;
};

const SCRIBE_TEXT =
  '<<pr-title>>Add the ledger export<</pr-title>>\n<<pr-body>>Exports the ledger.<</pr-body>>\n';

const delegationsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const runChild = async ({ world, role = 'implementer', index = 0 }: ChildParams) => {
  const outcome = await autoDelegates({
    world,
    spec: {
      children: [
        {
          role,
          task: `work ${index} on the ledger export`,
          reason: 'the next part of the work',
          mount: LEDGER_MOUNT.id,
          ...(role === 'implementer' && { publish: 'push' }),
        },
      ],
    },
    requestId: `request-${index + 1}`,
  });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  for (const row of await delegationsOf(world)) {
    if (row.state === 'awaiting_confirm') {
      await world.runtime.confirm({ delegationId: row.id, decision: 'confirm' });
      await world.runtime.drive(world.treeId);
      await world.runtime.settled();
    }
  }
  const turn = world.state.ports.childTurns[index];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  await childTurnEnds({
    world,
    index,
    text: `${role === 'scribe' ? SCRIBE_TEXT : ''}Done.\n<<step-done id="${turn.childAgentId}">>`,
  });
};

const pushesOf = async (world: RuntimeWorld) =>
  (await delegationsOf(world)).map((row) => publishOfResult({ result: row.result }));

const pullRequestOf = async (world: RuntimeWorld) =>
  pullRequestOfResult({ result: (await delegationsOf(world))[0]?.result });

const viewsOf = (world: RuntimeWorld) =>
  readAutoTreeViews({ db: world.state.world.db, sessionId: AUTO_SEED_SESSION });

const allowFirst = async (world: RuntimeWorld) => {
  const [ask] = (await viewsOf(world)).flatMap((view) => leadAsksOf({ view }));
  if (ask === undefined) {
    throw new Error('an ask was expected');
  }
  return createAskAnswerer({ runtimeOf: () => world.runtime })({ askId: ask.id, answer: 'allow' });
};

const LEVELS: ReadonlyArray<AutoLevel> = [1, 2, 3, 4, 5];

describe('a rule that forbids git push', () => {
  it.each(LEVELS)('makes the push of a run ask at level %s, and says why', async (level) => {
    const world = await worldOf({ level, rules: [{ text: 'git push *' }] });
    await runChild({ world });

    expect(world.state.ports.pushes).toEqual([]);
    expect(await pushesOf(world)).toMatchObject([{ state: 'awaiting_confirm', rule: FORBIDS }]);
    const [row] = publishRowsOf({ delegations: await delegationsOf(world) });
    expect(row?.facts).toEqual([FORBIDS]);
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain(
      `Waiting for the user to confirm the push of ${BRANCH} at abc123. ${FORBIDS}`,
    );
  });

  it('takes a yes for that push only', async () => {
    const world = await worldOf({ rules: [{ text: 'git push *' }] });
    await runChild({ world });

    expect(await allowFirst(world)).toBe('allowed');
    expect(world.state.ports.pushes).toHaveLength(1);

    world.state.ports.setSnapshots(PATH, [END, { ...END, head: 'def456' }]);
    await runChild({ world, index: 1 });

    expect(world.state.ports.pushes).toHaveLength(1);
    const states = (await pushesOf(world)).map((record) => record?.state);
    expect(states.sort()).toEqual(['awaiting_confirm', 'pushed']);
  });

  it.each<readonly [string, Rule]>([
    ['for all workspaces', { text: 'git push *', scope: 'global' }],
    ['for the project', { text: 'git push *', scope: 'project' }],
    ['for the session', { text: 'git push *', scope: 'session' }],
    ['that only asks', { text: 'git push *', decision: 'ask' }],
    ['on every git command', { text: 'git *' }],
  ])('holds the push %s', async (_name, rule) => {
    const world = await worldOf({ rules: [rule] });
    await runChild({ world });

    expect(world.state.ports.pushes).toEqual([]);
    expect(await pushesOf(world)).toMatchObject([{ state: 'awaiting_confirm' }]);
  });

  it.each<readonly [string, Rule]>([
    ['it is of another workspace', { text: 'git push *', workspaceId: 'workspace-northwind' }],
    ['it is of another project', { text: 'git push *', scope: 'project', projectId: 'other' }],
    ['it allows the push', { text: 'git push *', decision: 'allow' }],
    ['it names another command', { text: 'git pull *' }],
  ])('pushes as today when %s', async (_name, rule) => {
    const world = await worldOf({ rules: [rule] });
    await runChild({ world });

    expect(world.state.ports.pushes).toHaveLength(1);
  });

  it('asks even where an allow rule stands beside it', async () => {
    const world = await worldOf({
      rules: [
        { text: 'git push *', scope: 'global' },
        { text: 'git push *', decision: 'allow' },
      ],
    });
    await runChild({ world });

    expect(world.state.ports.pushes).toEqual([]);
  });

  it('asks for a force push whose answer was remembered', async () => {
    const world = await worldOf({ rules: [{ text: 'git push --force *' }] });
    const { db } = world.state.world;
    await db.execute(
      "UPDATE session_worktrees SET branch = ?, base_branch = 'main', branch_origin = 'adopted', project_id = ? WHERE id = ?",
      [BRANCH, PROJECT, LEDGER_MOUNT.id],
    );
    await rememberForceAllowed({
      db,
      workspaceId: WORKSPACE,
      entry: {
        sessionId: AUTO_SEED_SESSION,
        projectId: PROJECT,
        branch: BRANCH,
        allowedAt: 0,
      },
      base: 'main',
    });
    world.state.ports.setRemoteReads(PATH, [{ kind: 'sha', branch: BRANCH, sha: 'remote111' }]);
    world.state.ports.setAncestry(PATH, false);
    world.state.ports.setCommitRange(PATH, 'abc123~1', 'abc123', [
      { sha: 'abc123', subject: 'Add the export', author: 'ak@harborline.test' },
    ]);
    await runChild({ world });

    expect(world.state.ports.pushes).toEqual([]);
    expect(await pushesOf(world)).toMatchObject([
      {
        mode: 'force',
        state: 'awaiting_confirm',
        rule: 'A permission rule forbids "git push --force"',
      },
    ]);
  });

  it('holds a push that was planned a moment before the rule was saved', async () => {
    const world = await worldOf();
    const { ports } = world.state;
    ports.setRemoteReads(PATH, [{ kind: 'sha', branch: BRANCH, sha: 'remote111' }]);
    vi.spyOn(ports, 'isAncestor').mockImplementation(async () => {
      await saveRule({ world, rule: { text: 'git push *' } });
      return true;
    });
    await runChild({ world });

    expect(ports.pushes).toEqual([]);
    expect(await pushesOf(world)).toMatchObject([{ state: 'awaiting_confirm', rule: FORBIDS }]);
  });
});

describe('a pull request and its merge under a rule', () => {
  it('asks before the push that a pull request needs', async () => {
    const world = await worldOf({ rules: [{ text: 'git push *' }] });
    await runChild({ world, role: 'scribe' });

    expect(world.state.ports.publications).toEqual([]);
    expect(await pullRequestOf(world)).toMatchObject({ state: 'awaiting_push' });
    expect(await pushesOf(world)).toMatchObject([{ state: 'awaiting_confirm', rule: FORBIDS }]);
  });

  it('asks before opening one when the rule forbids gh pr create', async () => {
    const world = await worldOf({ rules: [{ text: 'gh pr create *' }] });
    await runChild({ world, role: 'scribe' });

    expect(world.state.ports.publications).toEqual([]);
    const [bar] = (await viewsOf(world)).flatMap((view) => askBarsOf({ view }));
    expect(bar).toMatchObject({
      kind: 'pull_request',
      detail: expect.stringContaining('A permission rule forbids "gh pr create"'),
    });

    await allowFirst(world);
    expect(world.state.ports.publications).toHaveLength(1);
  });

  it('asks before a merge when the rule forbids gh pr merge', async () => {
    const world = await worldOf({ rules: [{ text: 'gh pr merge *' }], merging: 'green' });
    await runChild({ world, role: 'scribe' });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.autoMerges).toEqual([]);
    const [bar] = (await viewsOf(world)).flatMap((view) => askBarsOf({ view }));
    expect(bar).toMatchObject({
      kind: 'merge',
      title: expect.stringMatching(/^Merge .* when its checks pass\?$/),
      detail: expect.stringContaining('A permission rule forbids "gh pr merge".'),
    });

    await allowFirst(world);
    expect(world.state.ports.autoMerges).toHaveLength(1);
  });

  it('still names the rule when GitHub refuses the merge you allowed', async () => {
    const world = await worldOf({ rules: [{ text: 'gh pr merge *' }], merging: 'green' });
    await runChild({ world, role: 'scribe' });
    world.state.ports.setAutoMergeOutcome(new Error('the checks are not set up'));

    await expect(allowFirst(world)).rejects.toThrow('the checks are not set up');

    const [bar] = (await viewsOf(world)).flatMap((view) => askBarsOf({ view }));
    expect(bar?.detail).toContain('A permission rule forbids "gh pr merge".');
  });

  it('never merges where the workspace never merges, rule or not', async () => {
    const world = await worldOf({ rules: [{ text: 'gh pr merge *' }], merging: 'never' });
    await runChild({ world, role: 'scribe' });

    expect((await pullRequestOf(world))?.merge).toBeUndefined();
  });
});
