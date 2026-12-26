// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { BOARD_LOAD_SCENES } from './board-load';
import { BOARD_CROWD_SESSIONS } from './seedBoardCrowd';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});

type ShowParams = { readonly id: keyof typeof BOARD_LOAD_SCENES };

const show = ({ id }: ShowParams) => {
  const Scene = BOARD_LOAD_SCENES[id];
  return render(<Scene />);
};

const LANES = ['open', 'running', 'in review', 'done'] as const;

type LaneParams = { readonly name: (typeof LANES)[number] };

const lane = ({ name }: LaneParams): Promise<HTMLElement> =>
  screen.findByRole('group', { name }, WAIT);

describe('the Board at three loads', () => {
  it('asks for the first task and offers no filter with no session', async () => {
    show({ id: 'board-load-none' });

    await screen.findByRole('heading', { name: 'What should get done first?' }, WAIT);
    expect(screen.queryByRole('button', { name: 'Filter sessions' })).toBeNull();
  });

  it('counts every session once across the lanes of a crowd', async () => {
    const { container } = show({ id: 'board-load-crowd' });
    await lane({ name: 'open' });

    const cards = container.querySelectorAll('[data-lane] article, [data-lane] [data-board-card]');
    expect(cards).toHaveLength(BOARD_CROWD_SESSIONS);
  });

  it('writes the number of each host its own way, several to a card', async () => {
    show({ id: 'board-load-crowd' });
    const review = within(await lane({ name: 'in review' }));

    review.getByRole('button', { name: 'Open pull request 400 open' });
    review.getByRole('button', { name: 'Open merge requests 415 open, 416 open' });
    review.getByRole('button', { name: 'Open pull requests 430 open, 431 open, 432 open' });
    review.getAllByText('payments-api and 2 more');
  });

  it('names the branch of a card that waits, on hover', async () => {
    show({ id: 'board-load-crowd' });
    const running = await lane({ name: 'running' });
    const card = running.querySelector('[data-board-card]');
    if (card === null) {
      throw new Error('no card waits in Running');
    }
    vi.useFakeTimers();
    fireEvent.mouseEnter(card);
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    const hover = within(screen.getByTestId('session-hover-card'));
    hover.getByText('hl/payout-hold-warning');
  });
});
