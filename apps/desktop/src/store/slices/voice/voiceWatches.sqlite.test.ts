vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { listVoiceWatches, moveVoiceWatch, saveVoiceWatch } from '@goodboy/db/voice-watches';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type PullRequestState,
  type TurnState,
  type VoiceWatchRecord,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  scriptedVoiceModel,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { checkVoiceWatches } from '../../../features/voice/watch/checkVoiceWatches';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

const FIXTURE_NOW = '2026-12-15T10:00:00.000Z';
const NOW = Date.parse(FIXTURE_NOW);
const HOUR = 60 * 60 * 1000;
const session = aSession({ goal: 'Retry webhooks without double credit' });
const REF = { repo: 'repo', number: 318 };
const NAMES = { 'pr 318': REF };

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let workspaceId: string;

type SeedParams = {
  readonly headSha?: string;
  readonly checks?: PullRequestState['checks'];
  readonly state?: PullRequestState['state'];
  readonly reviewDecision?: PullRequestState['reviewDecision'];
  readonly isAutoMerge?: boolean;
};

const seedPr = ({
  headSha = 'sha-1',
  checks = 'pending',
  state = 'open',
  reviewDecision = null,
  isAutoMerge = false,
}: SeedParams): void => {
  store.setState({
    githubStatus: { mode: 'gh-cli', available: true, user: 'mara-l' },
    sessionGithub: {
      [session.id]: {
        pr: {
          number: 318,
          title: 'Retry webhooks',
          url: 'https://github.com/harborline/payments-api/pull/318',
          isAutoMerge,
          state,
          mergeable: true,
          checks,
          baseBranch: 'main',
          headBranch: 'hl/retry-webhooks',
          isDraft: false,
          reviewDecision,
          body: '',
          updatedAt: FIXTURE_NOW,
          headSha,
          author: { login: 'mara-l', avatarUrl: null },
        },
        linkedIssues: [],
        fetchedAt: brandId<IsoDateTime>({ value: FIXTURE_NOW }),
        failedAt: null,
        loading: false,
        error: null,
        detail: null,
        detailFetchedAt: null,
        detailLoading: false,
        detailError: null,
      },
    },
  });
};

const kitOf = () => voiceTestKit({ store, extra: commandMap, names: NAMES });

type StartParams = {
  readonly args: Readonly<Record<string, string | { readonly spoken: string }>>;
  readonly commandId?: string;
};

const run = async ({ args, commandId = 'watch.create' }: StartParams) => {
  await store.getState().startPlan({
    utterance: 'test',
    ports: kitOf().ports,
    workspaceId: brandId<WorkspaceId>({ value: workspaceId }),
    steps: [{ commandId, args: { workspace: workspaceId, ...args } }],
  });
  return store.getState().voicePlan?.steps[0];
};

const watchCi = {
  condition: 'checksPassed',
  pullRequest: { spoken: 'pr 318' },
} as const;

const rows = () => listVoiceWatches({ db: storySqlite(), workspaceId });

const check = (now = NOW) =>
  checkVoiceWatches({ get: store.getState })({
    ports: kitOf().ports,
    now,
  });

const savedTurnOf = async (id: string): Promise<void> => {
  await storySqlite().execute(
    `INSERT OR IGNORE INTO voice_turns (id, workspace_id, origin, source, said, languages, place, status, outcome, is_tainted, steps, items, created_at, updated_at)
     VALUES (?, ?, 'user', 'typed', 'earlier', '[]', '{"label":"","refs":[]}', 'done', 'done', 0, '[]', '[]', 1, 1)`,
    [id, workspaceId],
  );
};

type PlantParams = {
  readonly id: string;
  readonly kind?: string;
  readonly expectedSha?: string | null;
  readonly expiresAt?: string;
  readonly isThen?: boolean;
  readonly state?: VoiceWatchRecord['state'];
};

const plant = async ({
  id,
  kind = 'checksPassed',
  expectedSha = 'sha-1',
  expiresAt = new Date(NOW + HOUR).toISOString(),
  isThen = true,
  state = 'waiting',
}: PlantParams): Promise<VoiceWatchRecord> => {
  await savedTurnOf(`turn-${id}`);
  const record: VoiceWatchRecord = {
    id,
    turnId: `turn-${id}`,
    workspaceId,
    condition: {
      kind,
      ref: { kind: 'pullRequest', id: 'repo#318', label: '#318' },
      expectedSha,
    },
    thenStep: isThen ? { commandId: 'pullRequest.merge', args: { pullRequest: REF } } : null,
    state,
    expiresAt,
    createdAt: new Date(NOW - HOUR).toISOString(),
  };
  await saveVoiceWatch({ db: storySqlite(), record });
  store.setState({ voiceWatches: { ...store.getState().voiceWatches, [id]: record } });
  return record;
};

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  store.setState({ sessions: [session], currentSessionId: session.id, voiceWatches: {} });
  workspaceId = kitOf().ports.readWorkspace() ?? 'ws-harborline';
  await storySqlite().execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [workspaceId, 'Harborline', 'harborline', 1, 1],
  );
  seedPr({});
});

describe('watch.create', () => {
  it('saves one waiting watch with the head commit, a day to live and the turn that asked', async () => {
    const step = await run({ args: watchCi });
    const [saved] = await rows();

    expect(step?.status).toBe('done');
    expect(step?.describe).toBe('Watch for the checks of #318 to pass');
    expect(saved).toMatchObject({
      workspaceId,
      state: 'waiting',
      turnId: store.getState().voicePlan?.id,
      condition: { kind: 'checksPassed', expectedSha: 'sha-1' },
      thenStep: null,
    });
    expect(Date.parse(saved?.expiresAt ?? '') - Date.parse(saved?.createdAt ?? '')).toBe(24 * HOUR);
    expect(Object.keys(store.getState().voiceWatches)).toEqual([saved?.id]);
  });

  it('undo stops exactly that watch and the stop can be undone', async () => {
    await run({ args: watchCi });
    const entry = voiceTurnListOf({ state: store.getState() })[0];

    await store.getState().undoHistoryEntry({ entryId: entry?.id ?? '', ports: kitOf().ports });

    expect((await rows()).map((watch) => watch.state)).toEqual(['stopped']);
    expect(Object.values(store.getState().voiceWatches).map((watch) => watch.state)).toEqual([
      'stopped',
    ]);
  });

  it('refuses a watch it already has instead of keeping two', async () => {
    await run({ args: watchCi });
    const second = await run({ args: watchCi });

    expect(second?.status).toBe('failed');
    expect(second?.reason).toBe("I'm already watching that.");
    expect(await rows()).toHaveLength(1);
  });

  it('refuses an eleventh open watch and saves nothing', async () => {
    for (let index = 0; index < 10; index += 1) {
      await plant({ id: `w-${index}`, kind: 'prMerged' });
    }

    const step = await run({ args: watchCi });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe('You already have 10 watches open. Stop one first.');
    expect(await rows()).toHaveLength(10);
  });

  it('says so when the thing already happened', async () => {
    seedPr({ checks: 'success' });

    const step = await run({ args: watchCi });

    expect(step?.reason).toBe('That already happened, so there is nothing to wait for.');
    expect(await rows()).toEqual([]);
  });

  it('does not save and says so when the database write fails', async () => {
    await storySqlite().execute('DROP TABLE voice_watches');

    const step = await run({ args: watchCi });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toBe("Couldn't save the watch. Nothing changed.");
    expect(store.getState().voiceWatches).toEqual({});
  });

  it('offers merge when green on the host instead of a watch', async () => {
    const step = await run({ args: { ...watchCi, then: 'merge' } });

    expect(step?.status).toBe('failed');
    expect(step?.reason).toContain('merge when green');
    expect(await rows()).toEqual([]);
  });

  it('watches checks plus a later merge once auto-merge is already on', async () => {
    seedPr({ isAutoMerge: true });
    const step = await run({ args: { ...watchCi, then: 'merge' } });
    const [saved] = await rows();

    expect(step?.status).toBe('done');
    expect(saved?.thenStep).toEqual({
      commandId: 'pullRequest.merge',
      args: { pullRequest: REF },
    });
  });

  it('watches an agent only while it is working', async () => {
    const agent = brandId<AgentId>({ value: 'agent-1' });
    store.setState({
      agentTurnState: {
        [agent]: { kind: 'idle', lastActivityAt: brandId<IsoDateTime>({ value: FIXTURE_NOW }) },
      },
    });

    const step = await run({ args: { condition: 'agentFinished', agent } });

    expect(step?.reason).toBe('That already happened, so there is nothing to wait for.');
  });
});

describe('watch.stop', () => {
  it('stops the named watch only, and undo brings it back', async () => {
    await plant({ id: 'w-ci' });
    await plant({ id: 'w-merge', kind: 'prMerged', isThen: false });

    const step = await run({
      commandId: 'watch.stop',
      args: { condition: 'prMerged', pullRequest: { spoken: 'pr 318' } },
    });

    expect(step?.status).toBe('done');
    expect((await rows()).map((watch) => `${watch.id}:${watch.state}`).sort()).toEqual([
      'w-ci:waiting',
      'w-merge:stopped',
    ]);
    const entry = voiceTurnListOf({ state: store.getState() })[0];
    expect(
      await store.getState().undoHistoryEntry({ entryId: entry?.id ?? '', ports: kitOf().ports }),
    ).toBe(true);
    expect((await rows()).filter((watch) => watch.state === 'waiting')).toHaveLength(2);
  });

  it('stops everything when told no target', async () => {
    await plant({ id: 'w-ci' });
    await plant({ id: 'w-merge', kind: 'prMerged' });

    await run({ commandId: 'watch.stop', args: {} });

    expect((await rows()).every((watch) => watch.state === 'stopped')).toBe(true);
  });

  it('says there is nothing to stop', async () => {
    const step = await run({ commandId: 'watch.stop', args: {} });

    expect(step?.reason).toBe('No watch matches that.');
  });
});

describe('checking the watches', () => {
  it('fires a met watch once, writes the line itself and asks before the merge', async () => {
    await plant({ id: 'w-ci' });
    seedPr({ checks: 'success' });

    const lines = await check();

    expect(lines).toEqual(['Checks of #318 passed. You asked me to merge it then.']);
    const plan = store.getState().voicePlan;
    expect(plan?.utterance).toBe('Checks of #318 passed. You asked me to merge it then.');
    expect(plan?.steps[0]).toMatchObject({ commandId: 'pullRequest.merge', status: 'needs' });
    expect(plan?.steps[0]?.pending).toMatchObject({ kind: 'confirm' });
    expect(store.getState().voiceTurns[plan?.id ?? '']?.origin).toBe('watch');
    expect((await rows())[0]?.state).toBe('fired');
  });

  it('still tells and writes the turn when the plan cannot start', async () => {
    await plant({ id: 'w-ci' });
    seedPr({ checks: 'success' });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { startPlan } = store.getState();
    store.setState({
      startPlan: async () => {
        throw new Error('no plan');
      },
    });

    const lines = await check();
    store.setState({ startPlan });

    const line = 'Checks of #318 passed. You asked me to merge it then.';
    expect(lines).toEqual([line]);
    const told = Object.values(store.getState().voiceTurns).filter((turn) => turn.said === line);
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({ origin: 'watch', status: 'failed', workspaceId });
  });

  it('does not merge until the developer says yes', async () => {
    await plant({ id: 'w-ci' });
    seedPr({ checks: 'success' });
    await check();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('needs');
    expect(store.getState().voicePlan?.steps[0]?.outcome).toBeNull();
  });

  it('acts once when another window already took the watch', async () => {
    await plant({ id: 'w-ci' });
    seedPr({ checks: 'success' });
    await moveVoiceWatch({ db: storySqlite(), id: 'w-ci', from: 'waiting', to: 'fired' });

    const lines = await check();

    expect(lines).toEqual([]);
    expect(store.getState().voicePlan).toBeNull();
  });

  it('acts once when two checks run at the same time', async () => {
    await plant({ id: 'w-ci' });
    seedPr({ checks: 'success' });

    const [first, second] = await Promise.all([check(), check()]);

    expect([...first, ...second]).toHaveLength(1);
  });

  it('tells and asks again when the pull request got new commits', async () => {
    await plant({ id: 'w-ci', expectedSha: 'sha-1' });
    seedPr({ checks: 'success', headSha: 'sha-2' });

    const lines = await check();

    expect(lines).toEqual(['#318 has new commits since you asked.']);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('needs');
  });

  it('only tells when there is no step to run', async () => {
    await plant({ id: 'w-ci', isThen: false });
    seedPr({ checks: 'success' });

    const lines = await check();

    expect(lines).toEqual(['Checks of #318 passed.']);
    expect(store.getState().voicePlan?.steps).toEqual([]);
  });

  it('keeps waiting while the checks still run', async () => {
    await plant({ id: 'w-ci' });

    expect(await check()).toEqual([]);
    expect((await rows())[0]?.state).toBe('waiting');
  });

  it('expires a watch after its day and says so in the thread', async () => {
    await plant({ id: 'w-ci', expiresAt: new Date(NOW - 1000).toISOString() });

    const lines = await check();

    expect(lines).toEqual(['Stopped waiting for the checks of #318 to pass: 24 hours passed.']);
    expect((await rows())[0]?.state).toBe('expired');
  });

  it('waits for a quiet moment instead of replacing a phrase in progress', async () => {
    await plant({ id: 'w-ci' });
    seedPr({ checks: 'success' });
    store.setState({ voiceMic: 'listening' });

    expect(await check()).toEqual([]);
    expect((await rows())[0]?.state).toBe('waiting');
    store.setState({ voiceMic: 'ready' });
    expect(await check()).toHaveLength(1);
  });
});

describe('each condition', () => {
  const readOf = async (kind: string) => {
    await plant({ id: `w-${kind}`, kind, isThen: false });
    return check();
  };

  it('checksFailed fires on a failing check', async () => {
    seedPr({ checks: 'failure' });
    expect(await readOf('checksFailed')).toEqual(['Checks of #318 failed.']);
  });

  it('prApproved fires on an approval', async () => {
    seedPr({ reviewDecision: 'approved' });
    expect(await readOf('prApproved')).toEqual(['#318 was approved.']);
  });

  it('prMerged fires on a merge', async () => {
    seedPr({ state: 'merged' });
    expect(await readOf('prMerged')).toEqual(['#318 was merged.']);
  });

  it('agentFinished fires when the agent stops working', async () => {
    const agent = brandId<AgentId>({ value: 'agent-1' });
    await savedTurnOf('turn-w-agent');
    const record: VoiceWatchRecord = {
      id: 'w-agent',
      turnId: 'turn-w-agent',
      workspaceId,
      condition: {
        kind: 'agentFinished',
        ref: { kind: 'agent', id: agent, label: 'Planner' },
        expectedSha: null,
      },
      thenStep: null,
      state: 'waiting',
      expiresAt: new Date(NOW + HOUR).toISOString(),
      createdAt: new Date(NOW - HOUR).toISOString(),
    };
    await saveVoiceWatch({ db: storySqlite(), record });
    const lastActivityAt = brandId<IsoDateTime>({ value: FIXTURE_NOW });
    const turnIs = (turn: TurnState): void =>
      store.setState({ voiceWatches: { 'w-agent': record }, agentTurnState: { [agent]: turn } });

    turnIs({ kind: 'starting', startedAt: lastActivityAt });
    expect(await check()).toEqual([]);
    turnIs({
      kind: 'blocked',
      runId: brandId<ProviderRunId>({ value: 'run-1' }),
      blockedAt: lastActivityAt,
    });
    expect(await check()).toEqual([]);

    turnIs({ kind: 'idle', lastActivityAt });
    expect(await check()).toEqual(['Planner finished.']);
  });
});

describe('from a spoken phrase through the loop', () => {
  const askForWatch = JSON.stringify({
    calls: [
      {
        tool: 'watch.create',
        args: { condition: 'checksPassed', pullRequest: { spoken: 'pr 318' } },
      },
    ],
    final: true,
  });

  it('saves the watch against the turn that asked, and tells the next phrase it is open', async () => {
    const model = scriptedVoiceModel();
    stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
    const base = kitOf().ports;
    const ports = {
      ...base,
      resolveArgs: async (request: Parameters<typeof base.resolveArgs>[0]) => {
        const result = await base.resolveArgs(request);
        return result.kind === 'resolved'
          ? { ...result, args: { workspace: workspaceId, ...result.args } }
          : result;
      },
    };
    model.say({ text: askForWatch });
    model.say({ text: JSON.stringify({ calls: [{ tool: 'say', args: { text: 'Yes.' } }] }) });

    await store.getState().submitUtterance({
      text: 'tell me when the checks on 318 pass',
      language: 'en',
      source: 'voice',
      ports,
    });
    const [saved] = await rows();
    await store.getState().submitUtterance({
      text: 'what are you waiting for',
      language: 'en',
      source: 'voice',
      ports,
    });

    expect(saved).toMatchObject({ state: 'waiting', condition: { kind: 'checksPassed' } });
    expect(Object.keys(store.getState().voiceTurns)).toContain(saved?.turnId);
    expect(model.prompts[1]?.userMessage).toContain('Open watches:');
    expect(model.prompts[1]?.userMessage).toContain('The checks of #318 to pass');
  });
});

describe('a watch and the phrase that came before it', () => {
  const loopOf = (status: 'working' | 'acting' | 'done' | 'failed' | 'stopped') => ({
    id: 'loop-before',
    said: 'merge it when the checks pass',
    planId: null,
    status,
    round: 1,
    calls: 1,
    isTainted: false,
    items: [],
  });

  it.each(['done', 'failed', 'stopped'] as const)(
    'still settles after a phrase that ended as %s',
    async (status) => {
      await plant({ id: 'w-after', expiresAt: new Date(NOW - 1).toISOString() });
      store.setState({ voiceLoop: loopOf(status) });

      await check();

      expect((await rows()).map((watch) => watch.state)).toEqual(['expired']);
    },
  );

  it.each(['working', 'acting'] as const)('waits while a phrase is %s', async (status) => {
    await plant({ id: 'w-during', expiresAt: new Date(NOW - 1).toISOString() });
    store.setState({ voiceLoop: loopOf(status) });

    await check();

    expect((await rows()).map((watch) => watch.state)).toEqual(['waiting']);
  });
});
