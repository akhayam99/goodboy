// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { formatUsd } from '@goodboy/ui';
import { ToastProvider } from '../../shared/components/Toast';
import { installFakeResizeObserver } from '../../test/fakeResizeObserver';
import { STORE_IMPORT_TIMEOUT_MS, importStore, resetStoryStore } from '../../store/storyHarness';
import type { StoryStore } from '../../store/storyHarness';
import { resetWorktreeStatusCache } from '../../store/runtime/worktreeStatuses/cache';
import { clearSceneInvoke } from '../../test/sceneInvoke';
import { MOCK_SCENES } from '../../app/components/MockScene/registry';
import { collectAskPackInput } from '../../features/session/ask/collectAskPackInput';
import { ContextTab } from '../../features/session/components/ContextTab';
import { seriesStripsOf } from '../../store/slices/pr-series/seriesStripsOf';
import { MountsScene } from '../../app/components/MockScene/scenes/MountsScene';

const SETTLE_MS = 2_000;

let useAppStore: StoryStore;

beforeAll(async () => {
  await import('../../features/session/components/SessionOverviewPane/LinkWorkPanel');
});

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  resetWorktreeStatusCache();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const advance = async (): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

type SceneParams = {
  readonly name: string;
};

const mountScene = async ({ name }: SceneParams): Promise<void> => {
  const Scene = MOCK_SCENES[name];
  if (Scene === undefined) {
    throw new Error(`${name} is not a registered scene`);
  }
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await advance();
};

const header = () => {
  const node = document.querySelector<HTMLElement>('[data-session-head]');
  if (node === null) {
    throw new Error('no session head');
  }
  return within(node);
};

type PresentParams = {
  readonly value: HTMLElement | null | undefined;
  readonly what: string;
};

const present = ({ value, what }: PresentParams): HTMLElement => {
  if (value === null || value === undefined) {
    throw new Error(`no ${what}`);
  }
  return value;
};

const next = () => within(screen.getByRole('region', { name: 'Next' }));

const branches = () => within(screen.getByRole('region', { name: 'Branches' }));

describe('Overview capabilities from the session Overview', () => {
  it('shows the goal as prose and opens it in the Context tab', async () => {
    await mountScene({ name: 'c05-overview-merged-next' });

    expect(screen.queryByRole('button', { name: /^Goal: Split the ledger/ })).toBeNull();
    const sessionId = Object.keys(useAppStore.getState().sessionSlots)[0] ?? '';
    const openContext = vi.fn();
    act(() => {
      useAppStore.setState((state) => ({
        openContextDrawer: openContext,
        sessionSlots: {
          ...state.sessionSlots,
          [sessionId]: [
            {
              key: 'goal',
              value: 'Reviewers read the ledger rewrite one part at a time.',
              enabled: true,
            },
          ],
        },
      }));
    });
    fireEvent.click(screen.getByRole('button', { name: /^Goal: Reviewers read the ledger/ }));
    await advance();

    expect(openContext).toHaveBeenCalledWith({ sessionId, section: 'goal' });
  });

  it('offers Add a goal and the quiet start on a blank session', async () => {
    await mountScene({ name: 'c05-overview-blank' });

    screen.getByRole('button', { name: 'Add a goal' });
    header().getByRole('button', { name: 'New in this session' });
  });

  it('leaves the chat provenance to Context, so the page opens on its state', async () => {
    await mountScene({ name: 'overview-header-provenance' });

    expect(screen.queryByRole('button', { name: /From chat: Payments retry design/ })).toBeNull();
  });

  it('keeps Write title and goal from linked work in the Context tab', async () => {
    await mountScene({ name: 'c05-overview-merged-next' });

    expect(
      header().queryByRole('button', { name: 'Write title and goal from linked work' }),
    ).toBeNull();
    const current = useAppStore.getState().currentSessionId;
    const session = useAppStore.getState().sessions.find((candidate) => candidate.id === current);
    if (session === undefined) {
      throw new Error('Missing session');
    }
    render(<ContextTab session={session} />);
    await advance();
    const action = screen.getByRole('button', { name: 'Write title and goal from linked work' });
    expect(action.getAttribute('data-variant')).toBe('quiet');
    expect(action.querySelector('svg')).not.toBeNull();
  });

  it('keeps a merged branch with a cleanup proposal as a row, and one delete under the list', async () => {
    await mountScene({ name: 'c05-overview-merged-next' });
    const state = useAppStore.getState();
    const [proposal] = state.mountCleanupProposals[state.currentSessionId ?? ''] ?? [];

    branches().getByRole('button', {
      name: new RegExp(`^${proposal?.branch ?? 'none'}, .*, Merged`),
    });
    branches().getByRole('button', { name: /^Delete \d+ merged branch/ });
  });

  it('asks for the branch drift decision as a row of Next, outside the filled block', async () => {
    await mountScene({ name: 'c05-overview-notices' });

    const decide = next().getByRole('button', { name: 'Use this branch here' });
    next().getByRole('button', { name: 'Keep both branches' });
    expect(decide.closest('[data-needs-you-rows]')).toBeNull();
  });

  it('offers Reopen on the row of a deleted branch, and Remove from session in its menu', async () => {
    await mountScene({ name: 'c05-overview-notices' });

    const reopen = present({
      value: branches()
        .getAllByRole('button', { name: /^Reopen / })
        .find(
          (button) =>
            button.closest('[data-branch-row]')?.textContent?.includes('Branch deleted') === true,
        ),
      what: 'Reopen on the deleted branch',
    });
    const row = present({
      value: reopen.closest<HTMLElement>('[data-branch-row]'),
      what: 'the row',
    });
    expect(row.textContent).toContain('Branch deleted');
    fireEvent.click(within(row).getByRole('button', { name: /actions$/ }));
    await advance();
    screen.getByRole('menuitem', { name: /^Remove from session/ });
  });

  it('keeps Reopen on a closed branch, and a failed Reopen says why in Next with Retry', async () => {
    render(
      <ToastProvider>
        <MountsScene variant="closed-rows" />
      </ToastProvider>,
    );
    await advance();
    const attempts: Array<string> = [];
    useAppStore.setState({
      attachMount: async ({ mountId }) => {
        attempts.push(mountId);
        throw new Error('fatal: the worktree path is already registered by another process');
      },
    });

    fireEvent.click(
      present({
        value: branches().getAllByRole('button', { name: /^Reopen / })[0],
        what: 'Reopen',
      }),
    );
    await advance();

    const alert = next().getByRole('alert');
    expect(alert.textContent).toMatch(/^Couldn't reopen /);
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    await advance();
    expect(attempts).toHaveLength(2);
  });

  it('keeps the first lap Publish on the Overview', async () => {
    await mountScene({ name: 'frame-first-lap-notice' });

    expect(screen.getAllByRole('button', { name: 'Publish' }).length).toBeGreaterThan(0);
  });

  it('keeps the unassigned notes on the Overview', async () => {
    render(
      <ToastProvider>
        <MountsScene variant="unassigned-notes" />
      </ToastProvider>,
    );
    await advance();

    screen.getByRole('region', { name: 'Unassigned comments' });
  });

  it('leaves the detached mount out of the Ask context and the worktree list', async () => {
    render(
      <ToastProvider>
        <MountsScene />
      </ToastProvider>,
    );
    await advance();
    const state = useAppStore.getState();
    const sessionId = state.currentSessionId;
    if (sessionId === null) {
      throw new Error('no current session');
    }

    const pack = collectAskPackInput({ state, sessionId, rightNow: [] });
    const branches = pack.branches.map((entry) => entry.branch);

    expect(branches).toContain('fix/ledger-reconciliation-idempotent-postings');
    expect(branches).not.toContain('fix/ledger-reconciliation-settlement-boundaries');
    expect(branches).not.toContain('fix/ledger-reconciliation-statement-backfill');
    expect(
      (state.sessionWorktreeRecords?.[sessionId] ?? []).map((record) => record.branch),
    ).not.toContain('fix/ledger-reconciliation-settlement-boundaries');
    expect(state.sessionWorktrees[sessionId]).not.toContain(
      '~/code/harborline/ledger-core-boundaries',
    );
  });

  it('reads the merged parts of the series strip from mounts the loader keeps', async () => {
    render(
      <ToastProvider>
        <MountsScene />
      </ToastProvider>,
    );
    await advance();
    const state = useAppStore.getState();
    const sessionId = state.currentSessionId;
    if (sessionId === null) {
      throw new Error('no current session');
    }

    const [strip] = seriesStripsOf({ state, sessionId });

    expect(strip?.parts.map((part) => part.state)).toEqual([
      'merged',
      'merged',
      'open',
      'open',
      'open',
      'planned',
    ]);
  });

  it('sums the seeded spend into the facts row of a plan under way, with no tiles and no Start', async () => {
    render(
      <ToastProvider>
        <MountsScene />
      </ToastProvider>,
    );
    await advance();
    const state = useAppStore.getState();
    const sessionId = state.currentSessionId;
    if (sessionId === null) {
      throw new Error('no current session');
    }
    const agents = state.sessionPhaseRuns[sessionId] ?? [];
    const spend = (state.sessionTelemetry[sessionId] ?? []).reduce(
      (sum, record) => sum + record.estimatedCostUsd,
      0,
    );
    const facts = present({
      value: document.querySelector<HTMLElement>('[data-overview-facts]'),
      what: 'the facts row',
    });

    expect(agents.length).toBeGreaterThan(0);
    expect(document.querySelector('[data-slot="session-kpis"]')).toBeNull();
    expect(facts.textContent).toContain(formatUsd(spend));
    expect(facts.textContent).toContain('agent time');
    expect(screen.queryByRole('button', { name: /^Start$/ })).toBeNull();
  });

  it('keeps the exact ask in front: the Needs you tile holds the question and its answers, no drawer', async () => {
    await mountScene({ name: 'c05-overview-running' });

    const column = present({
      value: document.querySelector<HTMLElement>('[data-central-column]'),
      what: 'the column',
    });
    const tile = present({
      value: column.querySelector<HTMLElement>('[data-needs-you-question]'),
      what: 'the question tile',
    });
    expect(tile.querySelectorAll('[data-answer]').length).toBeGreaterThan(0);
    within(tile).getByRole('textbox', { name: 'Your own answer' });
    expect(useAppStore.getState().drawer ?? null).toBeNull();
  });

  it('keeps the full log with its search one press away under Activity, and the spend once in the head', async () => {
    await mountScene({ name: 'c05-overview-running' });
    const column = present({
      value: document.querySelector<HTMLElement>('[data-central-column]'),
      what: 'the cards',
    });
    expect(document.querySelectorAll('[data-session-spend]')).toHaveLength(1);
    expect(column.querySelector('[data-session-spend]')).toBeNull();

    const log = present({
      value: column.querySelector<HTMLElement>('[data-overview-log]'),
      what: 'the log section',
    });
    expect(within(log).queryByRole('region', { name: 'Log entries' })).toBeNull();
    const navigate = vi.fn();
    useAppStore.setState({ navigate });
    fireEvent.click(within(log).getByRole('link', { name: 'Open activity' }));
    await advance();
    expect(navigate).toHaveBeenCalledWith({
      to: expect.objectContaining({ view: expect.objectContaining({ lens: 'activity' }) }),
    });
  });

  it('keeps an archived session read only with Restore', async () => {
    await mountScene({ name: 'c05-overview-archived' });

    header().getByRole('button', { name: /Restore/ });
    expect(header().queryByRole('button', { name: 'New in this session' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Next steps' })).toBeNull();
  });

  it('keeps the move of a task onto a branch by drag, from the linked tasks onto a row of Branches', async () => {
    await mountScene({ name: 'taskdrag-overbranch' });
    await advance();

    const aimed = document.querySelector('[data-scene-aim]');
    expect(aimed?.getAttribute('data-task-drop')).toBe('branch');
    expect(aimed?.closest('[data-overview-section="branches"]')).not.toBeNull();
  });
});
