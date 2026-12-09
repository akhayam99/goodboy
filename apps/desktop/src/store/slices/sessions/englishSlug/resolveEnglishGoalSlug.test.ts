// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../storyHarness')).dbModuleMock());

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('resolveEnglishGoalSlug', () => {
  it('names the branch from an English slug when the goal is Italian', async () => {
    const goal = 'Togliere percorso offline dalle campagne psi';
    stubStoryInvoke({ summarize_session: answerWith('remove-offline-path-psi-campaigns') });

    const slug = await resolve({ goal });

    expect(slug).toBe('remove-offline-path-psi-campaigns');
    expect(branchOf({ goal })).toBe('ak/remove-offline-path-psi-campaigns');
    expect(modelCalls()).toHaveLength(1);
  });

  it('keeps a ticket id from the goal in front of the English slug', async () => {
    const goal = 'GRW-1619 aggiungere la sezione fatture ai clienti di Harborline';
    stubStoryInvoke({ summarize_session: answerWith('add-invoices-section-harborline-customers') });

    await resolve({ goal });

    expect(branchOf({ goal })).toBe('ak/grw-1619-add-invoices-section-harborline');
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
    expect(branchOf({ goal })).toBe('ak/rimuovere-vecchio-pannello-cascadia');
  });

  it('falls back to the local slug when the model fails', async () => {
    const goal = 'Controllare il servizio ledger-core dopo il deploy';
    stubStoryInvoke({
      summarize_session: () => ({ stdout: '', stderr: 'no provider', exitCode: 1 }),
    });

    const slug = await resolve({ goal });

    expect(slug).toBeNull();
    expect(branchOf({ goal })).toBe('ak/controllare-servizio-ledger-core-dopo');
  });

  it('falls back to the local slug when the model takes longer than three seconds', async () => {
    vi.useFakeTimers();
    const goal = 'Spostare le notifiche di notify-relay nella coda';
    stubStoryInvoke({ summarize_session: () => new Promise<never>(() => undefined) });

    const pending = resolve({ goal });
    await vi.advanceTimersByTimeAsync(3_100);
    const slug = await pending;

    expect(slug).toBeNull();
    expect(branchOf({ goal })).toBe('ak/spostare-notifiche-notify-relay-coda');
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

    expect(buildBranchName(naming)).toBe('ak/pay-77-update-refund-rules-payments-api');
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
});
