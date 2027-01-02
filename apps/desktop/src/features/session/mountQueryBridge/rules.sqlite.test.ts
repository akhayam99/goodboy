import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Database } from '@goodboy/db';
import { brandId, type ProjectId, type SessionId, type WorkspaceId } from '@goodboy/types';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import { aMountView } from '../testing/aMountView';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const SESSION = brandId<SessionId>({ value: 'session-ledger' });
const LEDGER = brandId<ProjectId>({ value: 'project-ledger-core' });
const FORBIDS_PUSH = 'A permission rule forbids "git push"';

let useAppStore: StoryStore;
let executeMountRequest: typeof import('./index').executeMountRequest;
let db: Database;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ executeMountRequest } = await import('./index'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  db = await openStorySqlite();
  await db.execute('PRAGMA foreign_keys = OFF', []);
});

type Rule = Readonly<{
  text: string;
  decision?: 'allow' | 'deny' | 'ask';
  projectId?: ProjectId;
}>;

const saveRule = ({ text, decision = 'deny', projectId }: Rule): Promise<unknown> =>
  db.execute(
    `INSERT INTO permission_rules
       (id, scope, workspace_id, project_id, pattern_tool, pattern_args_matcher, decision, priority, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'Bash', ?, ?, 0, '2027-01-01T08:00:00.000Z', '2027-01-01T08:00:00.000Z')`,
    [
      `rule-${decision}-${text}`,
      projectId === undefined ? 'workspace' : 'project',
      projectId === undefined ? WORKSPACE : null,
      projectId ?? null,
      text,
      decision,
    ],
  );

type CheckParams = {
  readonly act: string;
  readonly isForce?: boolean;
  readonly projectId?: ProjectId | null;
};

const check = ({ act, isForce = false, projectId = LEDGER }: CheckParams) =>
  executeMountRequest({
    id: 'handoff-1',
    provider: 'rules',
    verb: 'check',
    workspaceId: WORKSPACE,
    sessionId: SESSION,
    projectId,
    args: { act, branch: 'ak/ledger-export', isForce },
  });

describe('the rules an agent outside a Lead meets at the bridge', () => {
  it.each(['push', 'pullRequest', 'merge'])('lets %s go when no rule names it', async (act) => {
    await saveRule({ text: 'git push', decision: 'allow' });
    await saveRule({ text: 'pnpm install' });

    expect(await check({ act })).toEqual({ ok: true, data: { rule: null } });
  });

  it.each(['push', 'pullRequest'])(
    'holds %s under a rule on git push, since both push the branch',
    async (act) => {
      await saveRule({ text: 'git push' });

      expect(await check({ act })).toEqual({ ok: true, data: { rule: FORBIDS_PUSH } });
    },
  );

  it('holds a pull request and a merge under the rule that names each', async () => {
    await saveRule({ text: 'gh pr create', decision: 'ask' });
    await saveRule({ text: 'gh pr merge' });

    expect(await check({ act: 'push' })).toEqual({ ok: true, data: { rule: null } });
    expect(await check({ act: 'pullRequest' })).toEqual({
      ok: true,
      data: { rule: 'A permission rule asks before "gh pr create"' },
    });
    expect(await check({ act: 'merge' })).toEqual({
      ok: true,
      data: { rule: 'A permission rule forbids "gh pr merge"' },
    });
  });

  it('holds a force push only under a rule on the force flag', async () => {
    await saveRule({ text: 'git push --force' });

    expect(await check({ act: 'push' })).toEqual({ ok: true, data: { rule: null } });
    expect(await check({ act: 'push', isForce: true })).toEqual({
      ok: true,
      data: { rule: 'A permission rule forbids "git push --force"' },
    });
  });

  it('reads the rules of every project of the session when the command names none', async () => {
    await saveRule({ text: 'glab mr merge', projectId: LEDGER });
    useAppStore.setState({
      loadSessionMounts: async () => [
        aMountView({
          key: 'ledger',
          sessionId: SESSION,
          projectId: LEDGER,
          projectName: 'ledger-core',
          branch: 'ak/ledger-export',
        }),
      ],
    });

    expect(await check({ act: 'merge', projectId: null })).toEqual({
      ok: true,
      data: { rule: 'A permission rule forbids "glab mr merge"' },
    });
  });

  it('answers with a failure, never a yes, when the rules cannot be read', async () => {
    await db.execute('DROP TABLE permission_rules', []);

    expect((await check({ act: 'push' })).ok).toBe(false);
  });

  it('answers with a failure for an act it does not know', async () => {
    expect((await check({ act: 'deploy' })).ok).toBe(false);
  });
});
