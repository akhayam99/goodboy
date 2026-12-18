// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../storyHarness')).dbModuleMock());

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aWorkspace, EMPTY_OVERRIDES } from '@goodboy/types/testing';
import { buildBranchName, DEFAULT_BRANCH_TEMPLATE } from '@goodboy/core/slug';
import {
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { sessionBranchNaming } from '../sessionBranchNaming';
import { resolveEnglishGoalSlug } from './resolveEnglishGoalSlug';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
});

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  vi.useRealTimers();
});

const answerWith = (result: string) =>
  vi.fn(() => ({ stdout: JSON.stringify({ result }), stderr: '', exitCode: 0 }));

type ResolveParams = {
  readonly goal: string;
  readonly taskIdentifiers?: ReadonlyArray<string>;
};

const resolve = ({ goal, taskIdentifiers }: ResolveParams) =>
  resolveEnglishGoalSlug({
    set: useAppStore.setState,
    get: useAppStore.getState,
    sessionId: null,
    goal,
    ...(taskIdentifiers === undefined ? {} : { taskIdentifiers }),
  });

const branchOf = ({ goal }: { readonly goal: string }): string => {
  const naming = sessionBranchNaming({
    template: DEFAULT_BRANCH_TEMPLATE,
    prefix: 'ak',
    user: null,
    goal,
  });
  return buildBranchName(naming);
};

const modelCalls = () =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'summarize_session');

type CallParams = {
  readonly call: ReadonlyArray<unknown>;
};

const argsOf = ({ call }: CallParams): Readonly<Record<string, unknown>> => {
  const wrapper = call[1];
  if (typeof wrapper !== 'object' || wrapper === null) {
    return {};
  }
  const inner: unknown = Reflect.get(wrapper, 'args');
  if (typeof inner !== 'object' || inner === null) {
    return {};
  }
  return Object.fromEntries(Object.entries(inner));
};

const modelCallArgs = (): ReadonlyArray<Readonly<Record<string, unknown>>> =>
  modelCalls().map((call) => argsOf({ call }));

describe('resolveEnglishGoalSlug', () => {
  it('names the branch from an English slug when the goal is Italian', async () => {
    const goal = 'Togliere percorso offline dalle campagne psi';
    stubStoryInvoke({ summarize_session: answerWith('remove-offline-path-psi-campaigns') });

    const slug = await resolve({ goal });

    expect(slug).toBe('remove-offline-path-psi-campaigns');
    expect(branchOf({ goal })).toBe('ak/feat-remove-offline-path-psi-campaigns');
    expect(modelCalls()).toHaveLength(1);
  });

  it('keeps a ticket id from the goal in front of the English slug', async () => {
    const goal = 'GRW-1619 aggiungere la sezione fatture ai clienti di Harborline';
    stubStoryInvoke({ summarize_session: answerWith('add-invoices-section-harborline-customers') });

    await resolve({ goal });

    expect(branchOf({ goal })).toBe('ak/feat-grw-1619-add-invoices-section');
  });

  it('asks once for the same goal and serves the answer from memory after that', async () => {
    const goal = 'Sistemare la tabella degli ordini di Northwind';
    stubStoryInvoke({ summarize_session: answerWith('fix-northwind-orders-table') });

    const first = await resolve({ goal });
    const second = await resolve({ goal });

    expect(first).toBe('fix-northwind-orders-table');
    expect(second).toBe('fix-northwind-orders-table');
    expect(modelCalls()).toHaveLength(1);
  });

  it('falls back to the local slug when the model answers with something that is not a slug', async () => {
    const goal = 'Rimuovere il vecchio pannello di Cascadia';
    stubStoryInvoke({ summarize_session: answerWith('Here is a branch name: remove the panel!') });

    const slug = await resolve({ goal });

    expect(slug).toBeNull();
    expect(branchOf({ goal })).toBe('ak/feat-rimuovere-vecchio-pannello-cascadia');
  });

  it('falls back to the local slug when the model fails', async () => {
    const goal = 'Controllare il servizio ledger-core dopo il deploy';
    stubStoryInvoke({
      summarize_session: () => ({ stdout: '', stderr: 'no provider', exitCode: 1 }),
    });

    const slug = await resolve({ goal });

    expect(slug).toBeNull();
    expect(branchOf({ goal })).toBe('ak/feat-controllare-servizio-ledger-core');
  });

  it('falls back to the local slug when the model takes longer than three seconds', async () => {
    vi.useFakeTimers();
    const goal = 'Spostare le notifiche di notify-relay nella coda';
    stubStoryInvoke({
      summarize_session: () => new Promise<never>(() => undefined),
      summarize_cancel: null,
    });

    const pending = resolve({ goal });
    await vi.advanceTimersByTimeAsync(3_100);
    const slug = await pending;

    expect(slug).toBeNull();
    expect(branchOf({ goal })).toBe('ak/feat-spostare-notifiche-notify-relay');
  });

  it('makes no model call for an English goal', async () => {
    const goal = 'Fix the layout of the member pages and check that the build still passes';
    stubStoryInvoke({ summarize_session: answerWith('should-not-be-used') });

    const slug = await resolve({ goal });

    expect(slug).toBeNull();
    expect(modelCalls()).toHaveLength(0);
    expect(branchOf({ goal })).toBe('ak/fix-layout-member-pages-check');
  });

  it('makes no model call for an empty or untitled goal', async () => {
    stubStoryInvoke({ summarize_session: answerWith('should-not-be-used') });

    const empty = await resolve({ goal: '   ' });
    const untitled = await resolve({ goal: 'Untitled session' });

    expect(empty).toBeNull();
    expect(untitled).toBeNull();
    expect(modelCalls()).toHaveLength(0);
  });

  it('names the English slug from the goal without the task id when a task is linked', async () => {
    const goal = '[PAY-77] Aggiornare le regole di rimborso su payments-api';
    stubStoryInvoke({ summarize_session: answerWith('update-refund-rules-payments-api') });

    await resolve({ goal, taskIdentifiers: ['PAY-77'] });
    const naming = sessionBranchNaming({
      template: DEFAULT_BRANCH_TEMPLATE,
      prefix: 'ak',
      user: null,
      goal,
      taskIdentifiers: ['PAY-77'],
    });

    expect(buildBranchName(naming)).toBe('ak/feat-pay-77-update-refund-rules-payments');
  });

  it('keeps an explicit slug and never reads the English one', async () => {
    const goal = 'Eliminare i log duplicati di Acme';
    stubStoryInvoke({ summarize_session: answerWith('remove-duplicate-acme-logs') });
    await resolve({ goal });

    const naming = sessionBranchNaming({
      template: DEFAULT_BRANCH_TEMPLATE,
      prefix: 'ak',
      user: null,
      goal,
      explicitSlug: 'my-own-slug',
    });

    expect(buildBranchName(naming)).toBe('ak/my-own-slug');
  });

  it('asks only a provider the workspace allows', async () => {
    const workspace = aWorkspace({ name: 'Harborline', slug: 'harborline' });
    useAppStore.setState({
      workspaces: [workspace],
      providers: (['anthropic', 'codex'] as const).map((id) => ({
        id,
        binary: id,
        capabilities: { models: [] },
        connection: 'connected' as const,
        version: null,
        identity: null,
        label: id,
        error: null,
        docsUrl: '',
      })),
      workspaceOverrides: {
        [workspace.id]: { ...EMPTY_OVERRIDES, providerPool: [{ id: 'codex', state: 'on' }] },
      },
    });
    const goal = 'Spostare il pannello ordini di Harborline nella barra laterale';
    stubStoryInvoke({ summarize_session: answerWith('move-harborline-orders-panel-sidebar') });

    await resolveEnglishGoalSlug({
      set: useAppStore.setState,
      get: useAppStore.getState,
      sessionId: null,
      workspaceId: workspace.id,
      goal,
    });

    expect(modelCallArgs().map((args) => args['providerId'])).toEqual(['codex']);
  });

  it('cancels the model run when the three seconds pass', async () => {
    vi.useFakeTimers();
    const goal = 'Aggiornare la guida di avvio rapido di Cascadia';
    stubStoryInvoke({
      summarize_session: () => new Promise<never>(() => undefined),
      summarize_cancel: null,
    });

    const pending = resolve({ goal });
    await vi.advanceTimersByTimeAsync(3_100);
    await pending;

    const runId = modelCallArgs()[0]?.['runId'];
    expect(runId).toEqual(expect.any(String));
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith('summarize_cancel', { runId });
  });

  it('gives up three seconds after the start even when a retry follows a backoff', async () => {
    vi.useFakeTimers();
    const goal = 'Ripulire i vecchi report di ledger-core dopo la migrazione';
    let calls = 0;
    stubStoryInvoke({
      summarize_session: () => {
        calls += 1;
        return calls === 1
          ? Promise.reject(new Error('boom'))
          : new Promise<never>(() => undefined);
      },
      summarize_cancel: null,
    });
    let isSettled = false;

    const pending = resolve({ goal }).then((slug) => {
      isSettled = true;
      return slug;
    });
    await vi.advanceTimersByTimeAsync(3_100);

    expect(isSettled).toBe(true);
    expect(await pending).toBeNull();
  });
});
