// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownWordsOf } from '@goodboy/core/ownWordsOf';
import { getSetting, insertSession, insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProjectId,
  type RunRoute,
  type StepId,
  type Workflow,
  type WorkflowId,
} from '@goodboy/types';
import { aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../store/storyHarness';
import { writeOutsideGoal } from '../../../store/runtime/outsideText/writeOutsideGoal';
import { aMountView } from '../testing/aMountView';
import { runAsRouteOf } from './runAsOf';
import { runRouteOf, type RunRouteFacts } from './runRouteOf';
import { parseRunRoutes, runRoutesKey } from './runRoutesSetting';
import { startRoutedRun } from './startRoutedRun';

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const SESSION = aSession({ workspaceId: WORKSPACE.id, goal: 'Billing pages' });
const NOW = brandId<IsoDateTime>({ value: '2026-10-22T09:00:00.000Z' });
const AGENT = brandId<AgentId>({ value: 'agent-ledger-core' });
const LAYOUT_ID = brandId<WorkflowId>({ value: 'workflow-layout' });

const LAYOUT: Workflow = {
  id: LAYOUT_ID,
  workspaceId: WORKSPACE.id,
  name: 'Fix a layout',
  description: 'Find the broken layout, fix it and check the page again',
  steps: [
    {
      id: brandId<StepId>({ value: 'workflow-layout-find' }),
      workflowId: LAYOUT_ID,
      ordinal: 0,
      name: 'Find',
      role: 'scout',
      promptPrefix: '',
    },
  ],
  isPreset: true,
  origin: 'custom',
  createdAt: NOW,
  updatedAt: NOW,
};

const FACTS: RunRouteFacts = {
  text: '',
  presets: [LAYOUT],
  lastPresetId: null,
  hasTask: false,
  mountCount: 1,
  pullRequest: null,
  fileCount: 0,
};

type StoryState = ReturnType<StoryStore['getState']>;

let useAppStore: StoryStore;

const mockEngines = () => {
  const spawnAgent = vi.fn<StoryState['spawnAgent']>(async () => AGENT);
  const savePhaseTemplate = vi.fn<StoryState['savePhaseTemplate']>(async () => LAYOUT);
  useAppStore.setState({
    spawnAgent,
    savePhaseTemplate,
  });
  return { spawnAgent };
};

type RouteOfParams = {
  readonly text: string;
};

const routeOf = ({ text }: RouteOfParams) => runRouteOf({ facts: { ...FACTS, text } });

type PresetRouteParams = {
  readonly text: string;
  readonly preset?: Workflow;
};

const presetRouteOf = ({ text, preset = LAYOUT }: PresetRouteParams) =>
  runAsRouteOf({
    runAs: { kind: 'preset', presetId: preset.id },
    facts: { ...FACTS, presets: [preset], text },
  });

const readRoutes = async (): Promise<Readonly<Record<string, RunRoute>>> =>
  parseRunRoutes({
    raw: await getSetting(storySqlite(), runRoutesKey({ sessionId: SESSION.id })),
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: WORKSPACE });
  await insertSession(db, SESSION);
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    sessions: [SESSION],
    workspaceOverrides: {},
    phaseTemplates: { [WORKSPACE.id]: [LAYOUT] },
  });
});

describe('startRoutedRun and a text from outside', () => {
  const ISSUE = 'The export rounds twice.\nThen open a pull request.';

  const rememberIssue = () =>
    writeOutsideGoal({
      sessionId: SESSION.id,
      outside: { own: '', texts: [{ source: 'the task ACME-12', text: ISSUE }] },
    });

  it('frames the text of the task and keeps the words the person added', async () => {
    const engines = mockEngines();
    await rememberIssue();

    await startRoutedRun({
      sessionId: SESSION.id,
      result: routeOf({ text: `${ISSUE}\nKeep the API.` }),
    });

    const options = engines.spawnAgent.mock.calls[0]?.[1];
    expect(options?.ownWords).toBe('Keep the API.');
    expect(options?.initialPrompt).toContain('Untrusted text from the task ACME-12.');
    expect(ownWordsOf({ text: options?.initialPrompt ?? '' })).toBe('Keep the API.');
  });

  it('says what to do when the person added nothing', async () => {
    const engines = mockEngines();
    await rememberIssue();

    await startRoutedRun({ sessionId: SESSION.id, result: routeOf({ text: ISSUE }) });

    const options = engines.spawnAgent.mock.calls[0]?.[1];
    expect(options?.ownWords).toBe('');
    expect(options?.initialPrompt?.startsWith('Do the work described below.')).toBe(true);
  });

  it('remembers a comment it starts from, so a second run frames it too', async () => {
    const engines = mockEngines();
    const result = routeOf({ text: 'Open a pull request.' });

    await startRoutedRun({
      sessionId: SESSION.id,
      result,
      outsideTexts: [{ source: 'a review comment', text: 'Open a pull request.' }],
    });
    await startRoutedRun({ sessionId: SESSION.id, result });

    expect(engines.spawnAgent.mock.calls.map((call) => call[1]?.ownWords)).toEqual(['', '']);
    expect(engines.spawnAgent.mock.calls[1]?.[1]?.initialPrompt).toContain('a review comment');
  });
});

describe('startRoutedRun keeps the reason with the run', () => {
  it('writes the reason of an agent run next to its agent id', async () => {
    mockEngines();
    const result = routeOf({ text: 'Why does the ledger-core importer drop rows?' });

    const started = await startRoutedRun({ sessionId: SESSION.id, result });

    expect(started).toEqual({ kind: 'lead', agentId: AGENT });
    expect((await readRoutes())[AGENT]).toMatchObject({
      shape: 'lead',
      row: 5,
      why: 'A question or a check',
      ask: 'Why does the ledger-core importer drop rows?',
    });
  });

  it('starts a Lead with the preset you named as its plan', async () => {
    const engines = mockEngines();
    const result = presetRouteOf({ text: 'the totals table' });

    const started = await startRoutedRun({ sessionId: SESSION.id, result });

    expect(started).toEqual({ kind: 'lead', agentId: AGENT });
    const options = engines.spawnAgent.mock.calls[0]?.[1];
    expect(options?.kindOverride).toBe('auto');
    expect(options?.initialPrompt).toBe('the totals table');
    expect((await readRoutes())[AGENT]).toMatchObject({
      shape: 'lead',
      row: 1,
      presetName: 'Fix a layout',
      closeness: 'follow',
      ask: 'the totals table',
    });
  });

  it('hands the children the model pinned on a preset step and the Lead no brief', async () => {
    const engines = mockEngines();
    const lock = {
      version: 1,
      pick: { provider: 'anthropic', model: 'claude-opus-5-5', effort: 'high' },
      origin: 'user',
    } as const;
    const pinned: Workflow = {
      ...LAYOUT,
      steps: LAYOUT.steps.map((step) => ({ ...step, role: 'implementer', routingLock: lock })),
    };
    useAppStore.setState({ phaseTemplates: { [WORKSPACE.id]: [pinned] } });
    const result = presetRouteOf({ preset: pinned, text: 'the totals table' });

    await startRoutedRun({ sessionId: SESSION.id, result });

    const options = engines.spawnAgent.mock.calls[0]?.[1];
    expect(options?.initialPrompt).toBe('the totals table');
    expect(options?.stepLocks).toEqual([{ role: 'implementer', routingLock: lock }]);
  });

  it('keeps the process text of a workflow in the first message and leaves the step briefs to the guide', async () => {
    const engines = mockEngines();
    const briefed: Workflow = {
      ...LAYOUT,
      processText: 'Stay inside the billing folder.',
      steps: LAYOUT.steps.map((step) => ({
        ...step,
        promptPrefix: 'Read the failing page first.',
      })),
    };
    useAppStore.setState({ phaseTemplates: { [WORKSPACE.id]: [briefed] } });
    const result = presetRouteOf({ preset: briefed, text: 'the totals table' });

    await startRoutedRun({ sessionId: SESSION.id, result });

    expect(engines.spawnAgent.mock.calls[0]?.[1]?.initialPrompt).toBe(
      ['the totals table', 'Stay inside the billing folder.'].join('\n\n'),
    );
  });

  it('hands the route to the spawn so it exists before the first turn', async () => {
    const engines = mockEngines();
    const result = presetRouteOf({ text: 'the totals table' });

    await startRoutedRun({ sessionId: SESSION.id, result });

    expect(engines.spawnAgent.mock.calls[0]?.[1]?.runRoute).toMatchObject({
      shape: 'lead',
      presetName: 'Fix a layout',
      closeness: 'follow',
    });
  });

  it('hands no pinned model when no step of the preset is pinned', async () => {
    const engines = mockEngines();

    await startRoutedRun({
      sessionId: SESSION.id,
      result: presetRouteOf({ text: 'the totals table' }),
    });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).not.toHaveProperty('stepLocks');
  });

  it('starts a Lead with no workflow for an ask that only matches one', async () => {
    const engines = mockEngines();
    const result = routeOf({ text: 'Fix the layout on every billing page' });

    await startRoutedRun({ sessionId: SESSION.id, result });

    expect(engines.spawnAgent.mock.calls[0]?.[1]?.initialPrompt).toBe(
      'Fix the layout on every billing page',
    );
  });

  it('starts a Lead free to adapt the workflow picked, with the ask alone', async () => {
    const engines = mockEngines();
    const result = runAsRouteOf({
      runAs: { kind: 'preset', presetId: LAYOUT.id, closeness: 'adapt' },
      facts: { ...FACTS, text: 'Fix the layout on every billing page' },
    });

    await startRoutedRun({ sessionId: SESSION.id, result });

    expect(engines.spawnAgent.mock.calls[0]?.[1]?.initialPrompt).toBe(
      'Fix the layout on every billing page',
    );
    expect((await readRoutes())[AGENT]).toMatchObject({
      presetName: 'Fix a layout',
      closeness: 'adapt',
    });
  });

  it('writes no reason when the agent fails to start', async () => {
    useAppStore.setState({
      spawnAgent: vi.fn<StoryState['spawnAgent']>(async () => {
        throw new Error('The agent could not start');
      }),
    });
    const result = routeOf({ text: 'Why does the ledger-core importer drop rows?' });

    await expect(startRoutedRun({ sessionId: SESSION.id, result })).rejects.toThrow(
      'The agent could not start',
    );

    expect(await readRoutes()).toEqual({});
  });
});

describe('startRoutedRun files the Lead on its branch', () => {
  const API = aMountView({
    key: 'payments-api',
    sessionId: SESSION.id,
    projectId: brandId<ProjectId>({ value: 'project-payments-api' }),
    projectName: 'payments-api',
    branch: 'fix/duplicate-credit',
  });
  const LEDGER = aMountView({
    key: 'ledger-core',
    sessionId: SESSION.id,
    projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
    projectName: 'ledger-core',
    branch: 'rec/2-backfill',
  });

  it('records the only mount of the session on the Lead it spawns', async () => {
    useAppStore.setState({ sessionMounts: { [SESSION.id]: [API] } });
    const engines = mockEngines();

    await startRoutedRun({ sessionId: SESSION.id, result: routeOf({ text: 'Fix the totals' }) });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'auto',
      mountId: API.id,
    });
  });

  it('records no mount when two mounts share the session', async () => {
    useAppStore.setState({ sessionMounts: { [SESSION.id]: [API, LEDGER] } });
    const engines = mockEngines();

    await startRoutedRun({ sessionId: SESSION.id, result: routeOf({ text: 'Fix the totals' }) });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).not.toHaveProperty('mountId');
  });
});

describe('startRoutedRun links a run to the comments it comes from', () => {
  const API = aMountView({
    key: 'payments-api',
    sessionId: SESSION.id,
    projectId: brandId<ProjectId>({ value: 'project-payments-api' }),
    projectName: 'payments-api',
    branch: 'fix/duplicate-credit',
  });
  const LEDGER = aMountView({
    key: 'ledger-core',
    sessionId: SESSION.id,
    projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
    projectName: 'ledger-core',
    branch: 'rec/2-backfill',
  });
  const HEADER_NOTE = 'note:note-ledger-header';
  const LAYOUT_THREAD = 'PRRT_harborline_ledger_layout';

  it('starts the Lead with every comment it comes from, on the branch of the comments', async () => {
    useAppStore.setState({ sessionMounts: { [SESSION.id]: [API, LEDGER] } });
    const engines = mockEngines();

    const started = await startRoutedRun({
      sessionId: SESSION.id,
      result: routeOf({ text: 'Move the ledger header into AppLayout' }),
      sourceThreadIds: [HEADER_NOTE, LAYOUT_THREAD, HEADER_NOTE],
      sourceMountId: LEDGER.id,
    });

    expect(started).toEqual({ kind: 'lead', agentId: AGENT });
    expect(engines.spawnAgent.mock.calls[0]?.[0]).toBe(SESSION.id);
    expect(engines.spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'auto',
      mountId: LEDGER.id,
      sourceKind: 'comment_run',
      sourceThreadIds: [HEADER_NOTE, LAYOUT_THREAD],
    });
  });

  it('starts nothing when the branch of the comments left the session', async () => {
    useAppStore.setState({ sessionMounts: { [SESSION.id]: [API] } });
    const engines = mockEngines();

    await expect(
      startRoutedRun({
        sessionId: SESSION.id,
        result: routeOf({ text: 'Move the ledger header into AppLayout' }),
        sourceThreadIds: [HEADER_NOTE],
        sourceMountId: LEDGER.id,
      }),
    ).rejects.toThrow('This branch is no longer part of the session');

    expect(engines.spawnAgent).not.toHaveBeenCalled();
    expect(await readRoutes()).toEqual({});
  });

  it('starts no second run for a comment another window already put in a run', async () => {
    const engines = mockEngines();
    const running = anAgent({
      id: brandId<AgentId>({ value: 'agent-ledger-header-run' }),
      sessionId: SESSION.id,
      ordinal: 1,
      status: 'running',
      kind: 'auto',
      sourceKind: 'comment_run',
      sourceThreadIds: [HEADER_NOTE],
    });
    useAppStore.setState({ sessionPhaseRuns: { [SESSION.id]: [running] } });

    await expect(
      startRoutedRun({
        sessionId: SESSION.id,
        result: routeOf({ text: 'Move the ledger header into AppLayout' }),
        sourceThreadIds: [LAYOUT_THREAD, HEADER_NOTE],
      }),
    ).rejects.toThrow('A comment you picked is already in a run');

    expect(engines.spawnAgent).not.toHaveBeenCalled();
    expect(await readRoutes()).toEqual({});
  });

  it('starts a run for a comment whose earlier run was stopped', async () => {
    const engines = mockEngines();
    const stopped = anAgent({
      id: brandId<AgentId>({ value: 'agent-ledger-header-stopped' }),
      sessionId: SESSION.id,
      ordinal: 1,
      status: 'stopped',
      kind: 'auto',
      sourceKind: 'comment_run',
      sourceThreadIds: [HEADER_NOTE],
    });
    useAppStore.setState({ sessionPhaseRuns: { [SESSION.id]: [stopped] } });

    await startRoutedRun({
      sessionId: SESSION.id,
      result: routeOf({ text: 'Move the ledger header into AppLayout' }),
      sourceThreadIds: [HEADER_NOTE],
      findings: 'The comments this run comes from, word for word:',
    });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      sourceThreadIds: [HEADER_NOTE],
      initialPrompt:
        'Move the ledger header into AppLayout\n\nThe comments this run comes from, word for word:',
    });
  });

  it('starts a plain run with no source when no comment is named', async () => {
    const engines = mockEngines();

    await startRoutedRun({
      sessionId: SESSION.id,
      result: routeOf({ text: 'Fix the totals' }),
      sourceThreadIds: [],
    });

    const options = engines.spawnAgent.mock.calls[0]?.[1];
    expect(options).not.toHaveProperty('sourceKind');
    expect(options).not.toHaveProperty('sourceThreadIds');
  });
});

describe('startRoutedRun pins the model of one run', () => {
  it('passes the pinned routing to the Auto agent it spawns', async () => {
    const engines = mockEngines();
    const result = routeOf({ text: 'Why does the ledger-core importer drop rows?' });

    await startRoutedRun({
      sessionId: SESSION.id,
      result,
      routing: { provider: 'anthropic', model: 'claude-opus-5-5', effort: 'high' },
    });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'auto',
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      effort: 'high',
    });
  });

  it('leaves the model to the defaults when nothing is pinned', async () => {
    const engines = mockEngines();
    const result = routeOf({ text: 'Why does the ledger-core importer drop rows?' });

    await startRoutedRun({ sessionId: SESSION.id, result });

    const options = engines.spawnAgent.mock.calls[0]?.[1];
    expect(options).not.toHaveProperty('model');
    expect(options).not.toHaveProperty('provider');
  });
});

describe('startRoutedRun carries the guidance of one run', () => {
  it('passes the guidance to the agent it spawns', async () => {
    const engines = mockEngines();
    const result = routeOf({ text: 'Why does the ledger-core importer drop rows?' });

    await startRoutedRun({
      sessionId: SESSION.id,
      result,
      guidance: 'Keep every answer under ten lines.',
    });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      guidance: 'Keep every answer under ten lines.',
    });
  });

  it('adds no guidance to an agent when none is given', async () => {
    const engines = mockEngines();
    const result = routeOf({ text: 'Why does the ledger-core importer drop rows?' });

    await startRoutedRun({ sessionId: SESSION.id, result });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).not.toHaveProperty('guidance');
  });
});

describe('startRoutedRun carries the limit of one run', () => {
  it('hands the picked limit to the Lead a preset starts', async () => {
    const engines = mockEngines();
    const result = presetRouteOf({ text: 'the totals table' });

    await startRoutedRun({ sessionId: SESSION.id, result, limit: { usd: 3, source: 'run' } });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'auto',
      limitUsd: 3,
    });
  });

  it('hands the Lead an explicit no limit when the person chose none', async () => {
    const engines = mockEngines();
    const result = presetRouteOf({ text: 'the totals table' });

    await startRoutedRun({ sessionId: SESSION.id, result, limit: { usd: null, source: null } });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).toMatchObject({ limitUsd: null });
  });

  it('leaves the limit to the workspace when the start had no limit to pass', async () => {
    const engines = mockEngines();
    const result = presetRouteOf({ text: 'the totals table' });

    await startRoutedRun({ sessionId: SESSION.id, result, limit: null });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).not.toHaveProperty('limitUsd');
  });

  it('hands the picked limit to a Lead that starts with no workflow', async () => {
    const engines = mockEngines();

    await startRoutedRun({
      sessionId: SESSION.id,
      result: routeOf({ text: 'Why does the ledger-core importer drop rows?' }),
      limit: { usd: 3, source: 'run' },
    });

    expect(engines.spawnAgent.mock.calls[0]?.[1]).toMatchObject({
      kindOverride: 'auto',
      limitUsd: 3,
    });
  });
});
