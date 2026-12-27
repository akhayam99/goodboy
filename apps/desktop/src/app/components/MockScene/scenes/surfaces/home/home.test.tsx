// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { WorkspaceBoard } from '../../../../../../features/workspace/components/StageBoard/WorkspaceBoard';
import { WORKSPACE_ID } from '../../BoardScene';
import { HOME_PLACE_SCENES } from './home';
import { LIFE_QUESTIONS } from './homeLifeContent';

const WAIT = { timeout: 15_000 };

type ShowParams = {
  readonly id: keyof typeof HOME_PLACE_SCENES;
};

const show = ({ id }: ShowParams) => {
  const Scene = HOME_PLACE_SCENES[id];
  return render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

const says = (sentence: string): Promise<void> =>
  waitFor(
    () =>
      expect(document.querySelector('[data-page-sentence]')?.textContent).toBe(`Home. ${sentence}`),
    WAIT,
  );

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

afterEach(async () => {
  cleanup();
  localStorage.clear();
  await Promise.all([
    import('../../../../KeepAliveWorkSurface'),
    import('../../../../../../features/session/components/SessionDraftPane'),
  ]);
});

const restOf = (): string => document.querySelector('[data-home-rest]')?.textContent ?? '';

const openDoor = async (name: string): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name }, WAIT));
};

describe('the Home scenes', () => {
  it('shows a full day in two sentences, with a list behind each word', async () => {
    show({ id: 'home-full' });

    await says('Two things wait for you.');
    await waitFor(() => expect(restOf()).toContain('Two sessions are at work.'), WAIT);
    screen.getByRole('button', { name: 'Help' });
    await openDoor('at work');
    expect(
      within(screen.getByRole('list', { name: 'At work' })).getAllByRole('listitem'),
    ).toHaveLength(2);
    await openDoor('stopped');
    expect(screen.queryByRole('list', { name: 'At work' })).toBeNull();
    expect(screen.getByRole('list', { name: 'What happened' }).textContent).toContain(
      'Weekly dependency sweep',
    );
  });

  it('counts what waits the same as the Board, and sends the rest of a long list there', async () => {
    show({ id: 'home-crowd' });
    await says('Nine things wait for you.');
    expect(restOf()).toContain('Six sessions are at work.');
    screen.getByRole('button', { name: '1 of 9, show all requests' });
    await openDoor('wait for you');
    expect(
      within(screen.getByRole('list', { name: 'What waits for you' })).getAllByRole('listitem'),
    ).toHaveLength(9);
    cleanup();

    render(
      <ToastProvider>
        <WorkspaceBoard workspaceId={WORKSPACE_ID} />
      </ToastProvider>,
    );

    await waitFor(
      () => expect(document.querySelectorAll('[data-needs-you-card]')).toHaveLength(9),
      WAIT,
    );
    expect(document.querySelectorAll('[data-lane="running"] [data-select-id]')).toHaveLength(6);
  });

  it('shows the longest question whole, with seven numbered answers and the box', async () => {
    show({ id: 'home-life' });

    await says('Seven things wait for you.');
    const [asked] = LIFE_QUESTIONS;
    const card = await screen.findByRole('group', { name: asked?.text ?? '' }, WAIT);
    within(card).getByText(asked?.text ?? '');
    for (const answer of asked?.answers ?? []) {
      expect(card.textContent).toContain(answer);
    }
    expect(card.querySelectorAll('[data-answer]')).toHaveLength(7);
    within(card).getByRole('textbox', { name: 'Your own answer' });
  });

  it('never puts the text of a request, a session or a meeting in its sentences', async () => {
    show({ id: 'home-life' });

    await says('Seven things wait for you.');
    await waitFor(() => expect(restOf()).toMatch(/meeting now|free until/), WAIT);
    expect(restOf().length).toBeLessThan(220);
  });

  it('puts the last five sessions on a quiet day, below a box of one line', async () => {
    show({ id: 'home-quiet' });

    await says('Nothing needs you now.');
    const box = within(screen.getByRole('region', { name: 'Start the next thing' })).getByRole(
      'textbox',
    );
    const list = await screen.findByRole('list', { name: 'Pick up where you left off' }, WAIT);
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(box.compareDocumentPosition(list)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    screen.getByRole('button', { name: 'All sessions' });
    within(list).getByRole('button', { name: /pull requests 318 open, 57 open, In review$/ });
    const today = await screen.findByRole('region', { name: 'Today' }, WAIT);
    await within(today).findByText('Northwind sync: payments-api rollout', undefined, WAIT);
    within(today).getByText('Reply to Mara about the rollout');
  });

  it('keeps one session alone on its list', async () => {
    show({ id: 'home-quiet-one' });

    await says('Nothing needs you now.');
    const list = await screen.findByRole('list', { name: 'Pick up where you left off' }, WAIT);
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'All sessions' })).toBeNull();
  });

  it('opens the whole form when the draft holds a goal', async () => {
    show({ id: 'home-quiet-open' });

    await says('Nothing needs you now.');
    await screen.findByRole('button', { name: 'Start' }, WAIT);
  });

  it('asks one question on the first day, and tells nothing else', async () => {
    show({ id: 'home-first' });

    await says('Nothing runs yet. What should get done first?');
    expect(document.querySelector('[data-home-rest]')).toBeNull();
    expect(document.querySelector('[data-home-pick-up]')).toBeNull();
  });

  it('says when an agent can work again, and keeps what waits open', async () => {
    show({ id: 'home-limit' });

    await says('Two things wait for you.');
    expect(restOf()).toMatch(/^No agent can work until /);
    await openDoor('No agent can work');
    expect(
      within(screen.getByRole('list', { name: 'When each account is back' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(5);
    expect(document.querySelector('[data-session-need="question"]')).not.toBeNull();
  });

  it('says nothing of the day without a calendar', async () => {
    show({ id: 'home-no-calendar' });

    await says('Two things wait for you.');
    await waitFor(() => expect(restOf()).toContain('stopped'), WAIT);
    expect(restOf()).not.toMatch(/meeting|free until/);
  });

  it('lights the row of Home, and opens the name menu with workspaces only', async () => {
    show({ id: 'home-full' });

    const row = await screen.findByRole('button', { name: 'Home' }, WAIT);
    expect(row.getAttribute('aria-current')).toBe('page');
    fireEvent.click(await screen.findByRole('button', { name: /Switch workspace/ }, WAIT));
    const dialog = await screen.findByRole('dialog', { name: 'Switch or open a workspace' }, WAIT);
    const names = within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(names.slice(-2)).toEqual(['New workspace', 'Workspace settings']);
    expect(within(dialog).queryByRole('button', { name: /^(Home|Impact|Workflows)$/ })).toBeNull();
  });
});
