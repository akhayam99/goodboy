// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { registerMockFixtures } from '../../../../../shared/lib/mockFixtures';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { captureLocation } from '../../../../../store/slices/navigation/captureLocation';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../test/sceneInvoke';
import { installFakeResizeObserver } from '../../../../../test/fakeResizeObserver';
import { MOCK_SCENES } from '../../registry';
import { mockArtifactProvenance, mockMountDiffStat } from '../../mockFixtureData';
import { SESSION_ID } from '../activityRunSeed';
import { U37_BRANCH_WORK_SCENES } from './branch-work';

const SETTLE_MS = 2_000;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  registerMockFixtures({
    readers: { mountDiffStat: mockMountDiffStat, artifactProvenance: mockArtifactProvenance },
  });
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    if (command === 'db_select') {
      return Promise.resolve([]);
    }
    return sceneInvoke({ command, args });
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  registerMockFixtures({
    readers: { mountDiffStat: () => null, artifactProvenance: () => null },
  });
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const settle = async (): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

const mount = async (): Promise<void> => {
  const Scene = U37_BRANCH_WORK_SCENES['u37-branch-work'];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await settle();
  expect(screen.queryByText('Something went wrong')).toBeNull();
};

const listOf = (): HTMLElement => screen.getByRole('list', { name: 'Runs on this branch' });

const rowOf = (name: RegExp): HTMLElement => {
  const row = within(listOf()).getByRole('button', { name }).closest('li');
  if (row === null) {
    throw new Error(`missing the row ${name}`);
  }
  return row;
};

const placeOf = () => captureLocation({ state: useAppStore.getState() }).place;

const arriveOnWork = (): void => {
  useAppStore.setState({ navigate: useAppStore.getInitialState().navigate });
  const mountPath = useAppStore.getState().sessionMounts[SESSION_ID]?.[0]?.worktreePath ?? null;
  act(() =>
    useAppStore
      .getState()
      .navigate({ to: branchPlace({ sessionId: SESSION_ID, mountPath, tab: 'work' }) }),
  );
};

describe('the u37 branch work scene', () => {
  it('registers the scene in the mock registry', () => {
    expect(MOCK_SCENES['u37-branch-work']).toBeDefined();
  });

  it('opens on the Runs tab as one list of runs, with no questions or artifacts of the branch', async () => {
    await mount();

    const strip = screen.getByRole('tablist', { name: 'Branch pages' });
    const work = within(strip).getByRole('tab', { name: /^Runs/ });
    expect(work.getAttribute('aria-selected')).toBe('true');
    expect(work.querySelector('[data-tab-count]')?.textContent).toBe('1');
    expect(document.querySelector('[data-branch-runs-line]')).toBeNull();
    listOf();
    expect(screen.queryByRole('heading', { level: 2, name: /^Questions/ })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: /^Artifacts/ })).toBeNull();
    expect(screen.queryByText('Duplicate credit audit')).toBeNull();
  });

  it('reads the waiting run as an Answer verb with its question under the title', async () => {
    await mount();

    const row = rowOf(/^Open Fix duplicate credit/);
    expect(row.textContent).toContain('Should the limit apply per endpoint or per event?');
    within(row).getByRole('button', { name: 'Answer' });
  });

  it('shows the same Runs count on every tab of the branch', async () => {
    await mount();
    const strip = screen.getByRole('tablist', { name: 'Branch pages' });
    const countOfWork = () =>
      within(strip).getByRole('tab', { name: /^Runs/ }).querySelector('[data-tab-count]')
        ?.textContent;

    for (const tab of within(strip).getAllByRole('tab')) {
      fireEvent.click(tab);
      await settle();
      expect(countOfWork()).toBe('1');
    }
  });

  it('lines the rows up on one grid: state, title, state word, age and verb', async () => {
    await mount();

    const cellOf = (row: Element | null, key: string) =>
      row?.querySelector(`[data-list-grid-cell="${key}"]`) ?? null;
    const row = within(listOf()).getByRole('button', { name: /^Open Fix duplicate credit/ });
    for (const key of ['state', 'title', 'word', 'age']) {
      expect(cellOf(row, key)).not.toBeNull();
    }
    expect(cellOf(row, 'word')?.textContent).toBe('Needs you');
    expect(cellOf(row, 'cost')).toBeNull();
    expect(cellOf(row, 'model')).toBeNull();
  });

  it('reads one state per row and folds the finished runs', async () => {
    await mount();

    const list = listOf();
    expect(within(list).getAllByText('Running')).toHaveLength(1);
    expect(within(list).getAllByText('Needs you')).toHaveLength(1);
    expect(within(list).queryByText('Done')).toBeNull();
    const fold = within(list).getByRole('button', { name: '1 finished' });

    fireEvent.click(fold);

    expect(within(list).getAllByText('Running')).toHaveLength(1);
    expect(within(list).getAllByText('Needs you')).toHaveLength(1);
    expect(within(list).getAllByText('Done')).toHaveLength(1);
    within(list).getByRole('button', { name: 'Hide finished' });
  });

  it('goes Back from a run opened on the tab to the Runs tab', async () => {
    await mount();
    arriveOnWork();

    fireEvent.click(within(listOf()).getByRole('button', { name: /^Open Fix duplicate credit/ }));
    const away = placeOf();
    expect(away.at === 'session' ? away.view.lens : null).toBe('workflows');
    expect(away.at === 'session' ? away.view.agentId : null).not.toBeNull();

    act(() => useAppStore.getState().up());

    const back = placeOf();
    expect(back.at === 'session' ? back.view.target : null).toMatchObject({
      kind: 'branch',
      tab: 'work',
    });
    expect(useAppStore.getState().branchTab[SESSION_ID]).toBe('work');
  });
});
