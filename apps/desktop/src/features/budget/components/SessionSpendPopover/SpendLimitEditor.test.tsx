// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../../features/chat/turn', async () =>
  (await import('../../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../../../features/permissions/permissions', async () =>
  (await import('../../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../../features/providers/providers', async () =>
  (await import('../../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../../features/providers/routing', async () =>
  (await import('../../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../../features/worktree/worktree', async () =>
  (await import('../../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../../store/storyHarness')).repoModuleMock(),
);
vi.mock('../../../../features/plans/plans', async () =>
  (await import('../../../../store/storyHarness')).plansModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AUTO_SEED_SESSION, seedAutoSession } from '@goodboy/db/test-helpers/auto-seeds';
import type { SessionBudget } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SpendLimitEditor } from './SpendLimitEditor';

const LIMIT: SessionBudget = {
  sessionId: AUTO_SEED_SESSION,
  softCapUsd: 20,
  onExceed: 'pause',
  warnRatio: 0.8,
};

let store: StoryStore;
const budgetSets: Array<unknown> = [];
const budgetClears: Array<unknown> = [];

type CapParams = {
  readonly args: unknown;
};

const capOf = ({ args }: CapParams): number =>
  typeof args === 'object' &&
  args !== null &&
  'softCapUsd' in args &&
  typeof args.softCapUsd === 'number'
    ? args.softCapUsd
    : LIMIT.softCapUsd;

const autoRunColumn = async () => {
  const rows = await rowsOf<{ readonly auto_run: number }>({
    sql: 'SELECT auto_run FROM sessions WHERE id = ?',
    params: [AUTO_SEED_SESSION],
  });
  return rows[0]?.auto_run;
};

const renderEditor = () => {
  const onDone = vi.fn();
  render(<SpendLimitEditor sessionId={AUTO_SEED_SESSION} limit={LIMIT} onDone={onDone} />);
  return onDone;
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await seedAutoSession({ db });
  budgetSets.length = 0;
  budgetClears.length = 0;
  stubStoryInvoke({
    budget_alerts_list: () => [],
    session_budget_set: (args: unknown) => {
      budgetSets.push(args);
      return { ...LIMIT, softCapUsd: capOf({ args }) };
    },
    session_budget_clear: (args: unknown) => {
      budgetClears.push(args);
      return null;
    },
  });
  store.setState({
    sessions: [aSession({ id: AUTO_SEED_SESSION, autoRun: false })],
    sessionBudgets: { [AUTO_SEED_SESSION]: LIMIT },
  });
});

afterEach(cleanup);

describe('SpendLimitEditor', () => {
  it('ends with cancel and save inline, and saving still sets the limit', async () => {
    const onDone = renderEditor();

    const save = screen.getByRole('button', { name: 'Save' });
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(save.closest('[data-slot="form-actions"]')).not.toBeNull();
    expect(cancel.parentElement).toBe(save.parentElement);

    fireEvent.click(save);
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(store.getState().sessionBudgets[AUTO_SEED_SESSION]).toEqual(LIMIT);
    expect(budgetSets).toHaveLength(1);
  });

  it('saves a session limit with cents typed into the field', async () => {
    const user = userEvent.setup();
    const onDone = renderEditor();

    await user.clear(screen.getByLabelText('Limit in dollars'));
    await user.type(screen.getByLabelText('Limit in dollars'), '2.50');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(store.getState().sessionBudgets[AUTO_SEED_SESSION]?.softCapUsd).toBe(2.5);
  });

  it('saves no guess for an amount that reads two ways, and says so in the field', async () => {
    const user = userEvent.setup();
    const onDone = renderEditor();

    await user.clear(screen.getByLabelText('Limit in dollars'));
    await user.type(screen.getByLabelText('Limit in dollars'), '1,000');

    screen.getByText('1,000 can mean 1000 or 1. Write one of the two.');
    expect(screen.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true);
    expect(onDone).not.toHaveBeenCalled();
    expect(budgetSets).toHaveLength(0);
  });

  it('removes the limit from the store', async () => {
    const onDone = renderEditor();

    fireEvent.click(screen.getByRole('button', { name: 'Remove limit' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(store.getState().sessionBudgets[AUTO_SEED_SESSION]).toBeUndefined();
    expect(budgetClears).toHaveLength(1);
  });

  it('holds the run setting: saving with the box ticked starts next steps without asking', async () => {
    const onDone = renderEditor();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Never stops' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(store.getState().sessions[0]?.autoRun).toBe(true);
    expect(await autoRunColumn()).toBe(1);
    expect(budgetSets).toHaveLength(1);
  });

  it('leaves the run setting alone when the box did not change', async () => {
    const onDone = renderEditor();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(budgetSets).toHaveLength(1);
    expect(store.getState().sessions[0]?.autoRun).toBe(false);
    expect(await autoRunColumn()).toBe(0);
  });

  it('keeps a run setting another window changed while the form was open', async () => {
    const onDone = renderEditor();

    act(() => {
      store.setState({ sessions: [aSession({ id: AUTO_SEED_SESSION, autoRun: true })] });
    });
    expect(screen.getByRole('checkbox', { name: 'Never stops' })).toHaveProperty('checked', true);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(budgetSets).toHaveLength(1);
    expect(store.getState().sessions[0]?.autoRun).toBe(true);
    expect(await autoRunColumn()).toBe(0);
  });

  it('says the limit saved when only the run setting failed, and the retry sends only that', async () => {
    injectDbFault({ match: /UPDATE sessions SET auto_run/, message: 'database is locked' });
    const onDone = renderEditor();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Never stops' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await screen.findByText(/Saved the limit, but couldn't change/);
    screen.getByText(/database is locked/);
    expect(onDone).not.toHaveBeenCalled();
    expect(budgetSets).toHaveLength(1);
    expect(store.getState().sessions[0]?.autoRun).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
    expect(budgetSets).toHaveLength(1);
    expect(store.getState().sessions[0]?.autoRun).toBe(true);
    expect(await autoRunColumn()).toBe(1);
  });

  it('cancels without touching the limit', () => {
    const onDone = renderEditor();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onDone).toHaveBeenCalledOnce();
    expect(budgetSets).toHaveLength(0);
    expect(store.getState().sessionBudgets[AUTO_SEED_SESSION]).toEqual(LIMIT);
  });
});
