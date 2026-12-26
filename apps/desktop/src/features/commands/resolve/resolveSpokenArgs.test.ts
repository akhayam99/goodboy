vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type AutoTreeId,
  type MountId,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  githubOf,
  importStore,
  isoAt,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { aView } from '../../auto/testing/autoViewFixtures';
import type { ArgKind } from '../argKind';
import type { CommandRisk } from '../commandRisk';
import type { RawArg } from '../rawArgs';
import type { ResolveResult } from '../resolveArgs';
import { screenOf } from '../screenOf';
import type { StepOutcome } from '../stepOutcome';
import { modelEntries } from './entries/modelEntries';
import { resolveSpokenArgs } from './resolveSpokenArgs';

type Ask = {
  readonly kind: ArgKind;
  readonly raw: RawArg;
  readonly choices?: ReadonlyArray<string>;
  readonly screen?: SessionId | null;
  readonly risk?: CommandRisk;
  readonly outcomes?: ReadonlyArray<StepOutcome | null>;
};

type SpokenParams = {
  readonly spoken: string;
};

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState(fx.state);
});

const ask = async ({
  kind,
  raw,
  choices,
  screen = null,
  risk = 'read',
  outcomes = [],
}: Ask): Promise<ResolveResult> =>
  resolveSpokenArgs({
    schema: { target: choices === undefined ? { kind } : { kind, choices } },
    raw: { target: raw },
    picked: {},
    outcomes,
    screen: { sessionId: screen },
    risk,
    state: store.getState(),
  });

const valueOf = async (params: Ask): Promise<unknown> => {
  const result = await ask(params);
  return result.kind === 'resolved' ? result.args['target'] : result;
};

const labelsOf = (result: ResolveResult): ReadonlyArray<string> =>
  result.kind === 'clarify' ? result.candidates.map((candidate) => candidate.label) : [];

describe('which folder, when two projects have a branch with the same name', () => {
  const BRANCH = 'nw/webhook-retry';

  beforeEach(() => {
    const [view] = store.getState().sessionMounts[fx.s2.id] ?? [];
    const [project] = fx.state.projects ?? [];
    if (view === undefined || project === undefined) {
      throw new Error('the fixture has no folder');
    }
    const relay = {
      ...project,
      id: brandId<ProjectId>({ value: 'project-notify-relay' }),
      name: 'notify-relay',
    };
    store.setState({
      projects: [...(fx.state.projects ?? []), relay],
      sessionMounts: {
        [fx.s2.id]: [
          { ...view, branch: BRANCH },
          {
            ...view,
            id: brandId<MountId>({ value: 'mount-notify-relay' }),
            projectId: relay.id,
            mountName: 'notify-relay',
            branch: BRANCH,
          },
        ],
      },
    });
  });

  it.each(['read', 'confirm'] as const)('asks which one, for a %s', async (risk) => {
    const result = await ask({ kind: 'mount', raw: { spoken: 'webhook retry' }, risk });

    expect(labelsOf(result)).toHaveLength(2);
  });
});

describe('which session, when many share a word', () => {
  const sync = (day: number) =>
    aSession({
      workspaceId: fx.workspace.id,
      goal: `Cascadia sync day ${day}`,
      updatedAt: isoAt({ value: `2026-12-${String(day).padStart(2, '0')}T09:00:00.000Z` }),
    });

  it('lists the latest activity first and counts the rest for Search or run', async () => {
    const days = [3, 9, 5, 12, 7];
    store.setState({ sessions: days.map(sync) });

    const result = await ask({ kind: 'session', raw: { spoken: 'cascadia sync' } });

    expect(labelsOf(result)).toEqual([
      'Cascadia sync day 12',
      'Cascadia sync day 9',
      'Cascadia sync day 7',
    ]);
    expect(result.kind === 'clarify' ? result.more : null).toBe(2);
  });

  it('counts nothing more when every match fits', async () => {
    store.setState({ sessions: [sync(3), sync(9)] });

    const result = await ask({ kind: 'session', raw: { spoken: 'cascadia sync' } });

    expect(labelsOf(result)).toEqual(['Cascadia sync day 9', 'Cascadia sync day 3']);
    expect(result.kind === 'clarify' ? result.more : null).toBeUndefined();
  });
});

describe('sessions by spoken name', () => {
  it('ses-01 resolves the rounding drift session', async () => {
    expect(await valueOf({ kind: 'session', raw: { spoken: 'rounding drift' } })).toBe(fx.s1.id);
  });

  it('ses-04 resolves the parquet session even though it is archived', async () => {
    expect(await valueOf({ kind: 'session', raw: { spoken: 'parquet' }, risk: 'confirm' })).toBe(
      fx.s4.id,
    );
  });

  it('ses-08 resolves the parquet migration', async () => {
    expect(await valueOf({ kind: 'session', raw: { spoken: 'parquet migration' } })).toBe(fx.s4.id);
  });

  it('ses-07 uses the project to tell two webhook sessions apart', async () => {
    expect(await valueOf({ kind: 'session', raw: { spoken: 'webhook di payments' } })).toBe(
      fx.s2.id,
    );
  });

  it('lead-05 finds a session from one word of its branch', async () => {
    expect(await valueOf({ kind: 'session', raw: { spoken: 'rounding' } })).toBe(fx.s1.id);
  });

  it('finds a session by its pull request number said as a word', async () => {
    expect(await valueOf({ kind: 'session', raw: { spoken: 'trecentodiciotto' } })).toBe(fx.s2.id);
  });

  it('ses-02 asks which one when two webhook sessions match', async () => {
    const result = await ask({ kind: 'session', raw: { spoken: 'webhooks' } });

    expect(result.kind).toBe('clarify');
    expect(labelsOf(result)).toEqual([fx.s2.goal, fx.s3.goal]);
    expect(result.kind === 'clarify' ? result.question : '').toBe('Which session?');
  });

  it('shows the project and the last activity on each candidate', async () => {
    const result = await ask({ kind: 'session', raw: { spoken: 'webhooks' } });

    const details = result.kind === 'clarify' ? result.candidates.map((c) => c.detail) : [];
    expect(details[0]).toContain('payments-api');
    expect(details[0]).toContain('ago');
    expect(details[1]).toContain('notify-relay');
  });

  it('says in plain words that nothing matches', async () => {
    expect(await ask({ kind: 'session', raw: { spoken: 'kubernetes' } })).toEqual({
      kind: 'notFound',
      reason: 'No session matches "kubernetes".',
    });
  });

  it('takes a clear first on a safe command and asks on a confirm command', async () => {
    const safe = await ask({ kind: 'session', raw: { spoken: 'ledger' } });
    const risky = await ask({ kind: 'session', raw: { spoken: 'ledger' }, risk: 'confirm' });

    expect(safe).toEqual({ kind: 'resolved', args: { target: fx.s4.id } });
    expect(risky.kind).toBe('clarify');
    expect(labelsOf(risky)).toEqual([fx.s4.goal, fx.s1.goal]);
  });

  it('keeps a deleted session out of the index', async () => {
    store.setState({
      sessions: store
        .getState()
        .sessions.map((session) =>
          session.id === fx.s1.id
            ? { ...session, deletedAt: isoAt({ value: '2026-12-15T12:00:00.000Z' }) }
            : session,
        ),
    });

    expect((await ask({ kind: 'session', raw: { spoken: 'rounding drift' } })).kind).toBe(
      'notFound',
    );
  });
});

describe('misheard project names', () => {
  it.each(['legger core', 'ledgercore', 'Ledger Core', 'ledger core'])(
    'resolves the project from "%s"',
    async (spoken) => {
      expect(await valueOf({ kind: 'project', raw: { spoken } })).toBe(fx.ledger.id);
    },
  );

  it.each(['notifi relay', 'notify relay'])('resolves the project from "%s"', async (spoken) => {
    expect(await valueOf({ kind: 'project', raw: { spoken } })).toBe(fx.notify.id);
  });

  it('ses-06 resolves ledger-core said plainly', async () => {
    expect(await valueOf({ kind: 'project', raw: { spoken: 'ledger-core' } })).toBe(fx.ledger.id);
  });
});

describe('agents and scripts', () => {
  it('agt-01 resolves the implementer', async () => {
    expect(await valueOf({ kind: 'agent', raw: { spoken: 'implementer' } })).toBe(fx.a1.id);
  });

  it('agt-02 resolves the reviewer', async () => {
    expect(await valueOf({ kind: 'agent', raw: { spoken: 'reviewer' } })).toBe(fx.a2.id);
  });

  it('agt-03 asks which model for a stronger one, and resolves an exact label', async () => {
    const modelOf = async ({ spoken }: SpokenParams): Promise<ResolveResult> =>
      resolveSpokenArgs({
        schema: { agent: { kind: 'agent' }, model: { kind: 'model' } },
        raw: { agent: { spoken: 'implementer' }, model: { spoken } },
        picked: {},
        outcomes: [],
        screen: { sessionId: null },
        risk: 'read',
        state: store.getState(),
      });

    const stronger = await modelOf({ spoken: 'più forte' });

    expect(stronger.kind).toBe('clarify');
    const label = labelsOf(stronger)[0] ?? '';
    expect(label).not.toBe('');

    const exact = await modelOf({ spoken: label });

    expect(exact.kind).toBe('resolved');
    expect(exact.kind === 'resolved' ? exact.args['agent'] : null).toBe(fx.a1.id);
  });

  it('agt-14 picks only models in the direction said, and refuses in plain words when none is', async () => {
    const modelOf = async ({ spoken }: SpokenParams): Promise<ResolveResult> =>
      resolveSpokenArgs({
        schema: { agent: { kind: 'agent' }, model: { kind: 'model' } },
        raw: { agent: { spoken: 'implementer' }, model: { spoken } },
        picked: {},
        outcomes: [],
        screen: { sessionId: null },
        risk: 'read',
        state: store.getState(),
      });
    const ranked = [...modelEntries({ state: store.getState(), agentId: fx.a1.id })].sort(
      (a, b) => (a.rank ?? 0) - (b.rank ?? 0),
    );
    const middle = ranked[Math.floor(ranked.length / 2)];
    const rankOf = (value: unknown): number =>
      ranked.find((entry) => entry.value === value)?.rank ?? Number.NaN;
    const valuesOf = (result: ResolveResult): ReadonlyArray<unknown> => {
      if (result.kind === 'resolved') {
        return [result.args['model']];
      }
      return result.kind === 'clarify' ? result.candidates.map((candidate) => candidate.value) : [];
    };
    expect(ranked.length).toBeGreaterThan(2);
    store.setState({ agentModelOverride: { [fx.a1.id]: String(middle?.value) } });
    const middleRank = rankOf(middle?.value);

    const cheaper = await modelOf({ spoken: 'più economico' });
    const stronger = await modelOf({ spoken: 'a stronger one' });

    expect(valuesOf(cheaper).length).toBeGreaterThan(0);
    expect(valuesOf(cheaper).every((value) => rankOf(value) < middleRank)).toBe(true);
    expect(valuesOf(stronger).length).toBeGreaterThan(0);
    expect(valuesOf(stronger).every((value) => rankOf(value) > middleRank)).toBe(true);

    store.setState({ agentModelOverride: { [fx.a1.id]: String(ranked[0]?.value) } });
    const none = await modelOf({ spoken: 'a cheaper model' });

    expect(none).toEqual({
      kind: 'notFound',
      reason: 'There is no cheaper model than the one in use.',
    });
  });

  it('term-02 resolves lint inside the named project', async () => {
    const result = await resolveSpokenArgs({
      schema: { project: { kind: 'project' }, script: { kind: 'script' } },
      raw: { project: { spoken: 'ledger-core' }, script: { spoken: 'lint' } },
      picked: {},
      outcomes: [],
      screen: { sessionId: null },
      risk: 'read',
      state: store.getState(),
    });

    expect(result).toEqual({
      kind: 'resolved',
      args: { project: fx.ledger.id, script: 'script-lint' },
    });
  });

  it('term-01 resolves test in the project of the current session, not in another project', async () => {
    const result = await resolveSpokenArgs({
      schema: { project: { kind: 'project' }, script: { kind: 'script' } },
      raw: { project: { spoken: 'current' }, script: { spoken: 'test' } },
      picked: {},
      outcomes: [],
      screen: { sessionId: fx.s1.id },
      risk: 'read',
      state: store.getState(),
    });

    expect(result).toEqual({
      kind: 'resolved',
      args: { project: fx.ledger.id, script: 'script-test' },
    });
  });

  it('asks which project when the script exists in several and no session is in scope, naming each project', async () => {
    const result = await ask({ kind: 'script', raw: { spoken: 'test' } });

    expect(result.kind).toBe('clarify');
    expect(labelsOf(result)).toEqual(['test', 'test', 'test']);
    expect(
      result.kind === 'clarify' ? result.candidates.map((candidate) => candidate.detail) : [],
    ).toEqual(expect.arrayContaining(['ledger-core', 'payments-api', 'notify-relay']));
  });

  it('term-07 resolves test within the projects of the target session, with no question', async () => {
    const result = await resolveSpokenArgs({
      schema: { session: { kind: 'session' }, script: { kind: 'script' } },
      raw: { session: { spoken: 'current' }, script: { spoken: 'test' } },
      picked: {},
      outcomes: [],
      screen: { sessionId: fx.s2.id },
      risk: 'act',
      state: store.getState(),
    });

    expect(result).toEqual({
      kind: 'resolved',
      args: { session: fx.s2.id, script: 'script-test-payments' },
    });
  });
});

describe('pull requests', () => {
  const PR = { repo: 'northwind/payments-api', number: 318 };

  it('git-03 resolves the PR of the webhook session from its words', async () => {
    expect(await valueOf({ kind: 'pullRequest', raw: { spoken: 'PR dei webhook' } })).toEqual(PR);
  });

  it.each(['318', '#318', 'PR 318', 'trecentodiciotto', 'three hundred eighteen'])(
    'git-04 resolves "%s" as the pull request number',
    async (spoken) => {
      expect(await valueOf({ kind: 'pullRequest', raw: { spoken }, risk: 'confirm' })).toEqual(PR);
    },
  );

  it('asks which repo when two pull requests share a number', async () => {
    store.setState({
      sessionGithub: {
        ...store.getState().sessionGithub,
        [fx.s3.id]: githubOf({ title: 'Verify the signature', headBranch: 'nw/webhook-signature' }),
      },
    });

    const result = await ask({ kind: 'pullRequest', raw: { spoken: '318' }, risk: 'confirm' });

    expect(result.kind).toBe('clarify');
    expect(result.kind === 'clarify' ? result.question : '').toBe('Which pull request?');
  });

  it('says in plain words that no pull request matches', async () => {
    expect(await ask({ kind: 'pullRequest', raw: { spoken: '999' } })).toEqual({
      kind: 'notFound',
      reason: 'No pull request matches "999".',
    });
  });
});

describe('places and choices in every language', () => {
  const PLACES = ['home', 'board', 'inbox', 'calendar', 'settings', 'workflows', 'notifications'];

  it.each([
    ['calendario', 'calendar'],
    ['calendar', 'calendar'],
    ['kalender', 'calendar'],
    ['calendrier', 'calendar'],
    ['impostazioni', 'settings'],
    ['settings', 'settings'],
    ['ajustes', 'settings'],
    ['einstellungen', 'settings'],
    ['tasks', 'inbox'],
    ['attivita', 'inbox'],
    ['notifiche', 'notifications'],
    ['flussi', 'workflows'],
    ['casa', 'home'],
  ])('nav: "%s" opens %s', async (spoken, place) => {
    expect(await valueOf({ kind: 'place', raw: { spoken }, choices: PLACES })).toBe(place);
  });

  it('nav-03 opens the models section of settings', async () => {
    expect(
      await valueOf({
        kind: 'choice',
        raw: 'modelli',
        choices: ['models', 'appearance', 'shortcuts'],
      }),
    ).toBe('models');
  });

  it('look-04 keeps an exact choice as it is', async () => {
    expect(
      await valueOf({ kind: 'choice', raw: 'browser', choices: ['browser', 'terminal'] }),
    ).toBe('browser');
  });

  it('set-02 resolves a setting from the words of its key', async () => {
    expect(
      await valueOf({
        kind: 'setting',
        raw: { spoken: 'banner when away' },
        choices: ['bannerWhenAway', 'soundOnDone'],
      }),
    ).toBe('bannerWhenAway');
  });

  it('maps session lens names said in italian', async () => {
    expect(
      await valueOf({
        kind: 'choice',
        raw: 'modifiche',
        choices: ['overview', 'runs', 'artifacts', 'context', 'changes', 'review'],
      }),
    ).toBe('changes');
  });

  it('does not invent a place that is not offered', async () => {
    expect((await ask({ kind: 'place', raw: { spoken: 'pizza' }, choices: PLACES })).kind).toBe(
      'notFound',
    );
  });
});

describe('scalars', () => {
  it('keeps text as it was said', async () => {
    expect(await valueOf({ kind: 'text', raw: 'arrotondamento export' })).toBe(
      'arrotondamento export',
    );
  });

  it.each([
    [{ spoken: 'five' }, 5],
    [{ spoken: 'cinque' }, 5],
    [5, 5],
    ['12.5', 12.5],
  ])('reads %j as the number %d', async (raw, expected) => {
    expect(await valueOf({ kind: 'number', raw })).toBe(expected);
  });

  it('says when there is no number', async () => {
    expect((await ask({ kind: 'money', raw: { spoken: 'a lot' } })).kind).toBe('notFound');
  });
});

describe('this and that', () => {
  it.each(['this', 'questa', 'qui', 'current', 'la sessione', 'this session'])(
    'ses-03 "%s" is the session on screen',
    async (spoken) => {
      expect(await valueOf({ kind: 'session', raw: { spoken }, screen: fx.s2.id })).toBe(fx.s2.id);
    },
  );

  it('reads the project, the branch and the pull request of the screen session', async () => {
    const screen = fx.s2.id;

    expect(await valueOf({ kind: 'project', raw: { spoken: 'this project' }, screen })).toBe(
      fx.payments.id,
    );
    expect(await valueOf({ kind: 'branch', raw: { spoken: 'this branch' }, screen })).toBe(
      'nw/webhook-retry',
    );
    expect(await valueOf({ kind: 'pullRequest', raw: { spoken: 'this' }, screen })).toEqual({
      repo: 'northwind/payments-api',
      number: 318,
    });
  });

  it('asks instead of guessing when nothing is on screen', async () => {
    const result = await ask({ kind: 'session', raw: { spoken: 'this' }, screen: null });

    expect(result.kind).toBe('clarify');
    expect(labelsOf(result)[0]).toBe(fx.s2.goal);
  });

  it('neg-04 "merge it" with no pull request on screen asks which one', async () => {
    const result = await ask({
      kind: 'pullRequest',
      raw: { spoken: 'it' },
      screen: null,
      risk: 'confirm',
    });

    expect(result.kind).toBe('clarify');
    expect(labelsOf(result)).toEqual(['payments-api#318 Retry webhooks without double credit']);
  });

  it('says there is nothing to pick from when the index is empty', async () => {
    store.setState({ sessionGithub: {} });

    expect(await ask({ kind: 'pullRequest', raw: { spoken: 'it' }, risk: 'confirm' })).toEqual({
      kind: 'notFound',
      reason: 'There is no pull request to pick from.',
    });
  });

  it('git-03 hands the session of a merged pull request to the next step', async () => {
    const outcomes: ReadonlyArray<StepOutcome | null> = [
      { isOk: true, touched: [{ kind: 'pullRequest', id: 'northwind/payments-api#318' }] },
      null,
    ];

    expect(await valueOf({ kind: 'session', raw: { from: 'step1' }, outcomes })).toBe(fx.s2.id);
  });

  it('multi-01 hands the session opened by step 1 to step 3', async () => {
    const outcomes: ReadonlyArray<StepOutcome | null> = [
      { isOk: true, touched: [{ kind: 'session', id: fx.s2.id }] },
      { isOk: true, touched: [{ kind: 'agent', id: fx.a2.id }] },
      null,
    ];

    expect(await valueOf({ kind: 'session', raw: { from: 'step1' }, outcomes })).toBe(fx.s2.id);
    expect(await valueOf({ kind: 'session', raw: { from: 'step2' }, outcomes })).toBe(fx.s2.id);
  });

  it('"that" and "it" take what the latest step touched', async () => {
    const outcomes: ReadonlyArray<StepOutcome | null> = [
      { isOk: true, touched: [{ kind: 'session', id: fx.s3.id }] },
      { isOk: true, touched: [{ kind: 'session', id: fx.s1.id }] },
      null,
    ];

    expect(await valueOf({ kind: 'session', raw: { spoken: 'that' }, outcomes })).toBe(fx.s1.id);
    expect(await valueOf({ kind: 'session', raw: { spoken: 'quella' }, outcomes })).toBe(fx.s1.id);
  });

  it('says so when the step left nothing to use', async () => {
    const outcomes: ReadonlyArray<StepOutcome | null> = [{ isOk: false, reason: 'No.' }, null];

    expect(await ask({ kind: 'session', raw: { from: 'step1' }, outcomes })).toEqual({
      kind: 'notFound',
      reason: 'Step 1 left no session to use.',
    });
  });
});

describe('a spoken pick', () => {
  it('uses the candidate picked by the user and does not search again', async () => {
    const result = await resolveSpokenArgs({
      schema: { target: { kind: 'session' } },
      raw: { target: { spoken: 'webhooks' } },
      picked: { target: fx.s3.id },
      outcomes: [],
      screen: { sessionId: null },
      risk: 'read',
      state: store.getState(),
    });

    expect(result).toEqual({ kind: 'resolved', args: { target: fx.s3.id } });
  });

  it('asks for a value that was never said', async () => {
    const result = await resolveSpokenArgs({
      schema: { target: { kind: 'session' } },
      raw: {},
      picked: {},
      outcomes: [],
      screen: { sessionId: null },
      risk: 'read',
      state: store.getState(),
    });

    expect(result.kind).toBe('notFound');
  });

  it('picks one of two live Leads of a session by words of its own ask', async () => {
    const backfill = aView({ rootAsk: 'Drop the old webhook table' });
    const guard = aView({ rootAsk: 'Add the retry guard' });
    const guardRoot = brandId<AgentId>({ value: 'agent-auto-guard' });
    store.setState({
      autoTreeViews: {
        [fx.s2.id]: [
          { ...backfill, tree: { ...backfill.tree, sessionId: fx.s2.id } },
          {
            ...guard,
            tree: {
              ...guard.tree,
              id: brandId<AutoTreeId>({ value: 'tree-guard' }),
              sessionId: fx.s2.id,
              rootAgentId: guardRoot,
            },
          },
        ],
      },
    });
    const CURRENT = { spoken: 'current' };
    const leadOf = async ({ spoken }: SpokenParams): Promise<ResolveResult> =>
      resolveSpokenArgs({
        schema: { session: { kind: 'session' }, lead: { kind: 'lead' } },
        raw: spoken === '' ? { session: CURRENT } : { session: CURRENT, lead: { spoken } },
        picked: {},
        outcomes: [],
        screen: { sessionId: fx.s2.id },
        risk: 'act',
        state: store.getState(),
      });

    const unsaid = await leadOf({ spoken: '' });
    const said = await leadOf({ spoken: 'the retry guard' });

    expect(labelsOf(unsaid)).toEqual(
      expect.arrayContaining(['Drop the old webhook table', 'Add the retry guard']),
    );
    expect(said).toEqual({ kind: 'resolved', args: { session: fx.s2.id, lead: guardRoot } });
  });

  it('lead-02 skips an optional value that was never said and keeps the rest', async () => {
    const result = await resolveSpokenArgs({
      schema: { target: { kind: 'session' }, reason: { kind: 'text', isOptional: true } },
      raw: { target: { spoken: 'current' } },
      picked: {},
      outcomes: [],
      screen: { sessionId: fx.s1.id },
      risk: 'read',
      state: store.getState(),
    });

    expect(result).toEqual({ kind: 'resolved', args: { target: fx.s1.id } });
  });

  it('fills an unsaid screen session from the plan screen and skips it with none', async () => {
    const schema = {
      tool: { kind: 'choice' as const, choices: ['ask'] },
      session: { kind: 'session' as const, isOptional: true, isScreenDefault: true },
    };
    const seen = await resolveSpokenArgs({
      schema,
      raw: { tool: 'ask' },
      picked: {},
      outcomes: [],
      screen: { sessionId: fx.s2.id },
      risk: 'reversible',
      state: store.getState(),
    });
    const none = await resolveSpokenArgs({
      schema,
      raw: { tool: 'ask' },
      picked: {},
      outcomes: [],
      screen: { sessionId: null },
      risk: 'reversible',
      state: store.getState(),
    });

    expect(seen).toEqual({ kind: 'resolved', args: { tool: 'ask', session: fx.s2.id } });
    expect(none).toEqual({ kind: 'resolved', args: { tool: 'ask' } });
  });

  it('fills an unsaid workspace from the workspace open when the plan starts', async () => {
    const workspaceId = store.getState().currentWorkspaceId;
    const result = await resolveSpokenArgs({
      schema: {
        text: { kind: 'text' },
        workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
      },
      raw: { text: 'call Robin Hale' },
      picked: {},
      outcomes: [],
      screen: { sessionId: null },
      risk: 'reversible',
      state: store.getState(),
    });

    expect(workspaceId).not.toBeNull();
    expect(result).toEqual({
      kind: 'resolved',
      args: { text: 'call Robin Hale', workspace: workspaceId },
    });
  });

  it('keeps the workspace the plan was made in after the screen moved to another', async () => {
    const planned = store.getState().currentWorkspaceId;
    const screen = screenOf({ state: store.getState() });
    store.setState({ currentWorkspaceId: brandId<WorkspaceId>({ value: 'ws-cascadia' }) });

    const result = await resolveSpokenArgs({
      schema: {
        text: { kind: 'text' },
        workspace: { kind: 'workspace', isOptional: true, isScreenDefault: true },
      },
      raw: { text: 'call Robin Hale' },
      picked: {},
      outcomes: [],
      screen,
      risk: 'reversible',
      state: store.getState(),
    });

    expect(planned).not.toBeNull();
    expect(result).toEqual({
      kind: 'resolved',
      args: { text: 'call Robin Hale', workspace: planned },
    });
  });
});
