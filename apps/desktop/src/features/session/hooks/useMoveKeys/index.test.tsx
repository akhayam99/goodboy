// @vitest-environment happy-dom
vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 18, 10, 31, 0));
});

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';
import { shortcutGlyphs, type ShortcutId } from '../../../../shared/keyboard/registry';
import { captureLocation } from '../../../../store/slices/navigation/captureLocation';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { sceneInvoke, clearSceneInvoke } from '../../../../test/sceneInvoke';
import { resetWorktreeStatusCache } from '../../../../store/runtime/worktreeStatuses/cache';
import { AutoReleaseContext } from '../../../auto/autoReleaseContext';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import {
  COLUMN_SESSION_ID,
  seedCentralColumn,
} from '../../../../app/components/MockScene/scenes/u26/centralColumnSeed';

let useAppStore: Awaited<ReturnType<typeof importStore>>;
let SessionOverviewPane: typeof import('../../components/SessionOverviewPane').SessionOverviewPane;

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
  ({ SessionOverviewPane } = await import('../../components/SessionOverviewPane'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  window.localStorage.clear();
  await resetStoryStore();
  resetWorktreeStatusCache();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(cleanup);

afterAll(() => {
  vi.useRealTimers();
});

const show = async () => {
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId: COLUMN_SESSION_ID }) });
  const session = useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === COLUMN_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <AutoReleaseContext.Provider value>
          <SessionOverviewPane session={session} />
        </AutoReleaseContext.Provider>
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
};

const PUSH_BRANCH = 'suggestion:push-branch:mock-central-mount-payments-api';

const QUESTION = 'question:mock-central-question-cap';

const REBASE = 'suggestion:rebase-project:mock-run-session-webhooks';

type PressParams = {
  readonly id: ShortcutId;
  readonly target?: Element;
};

const press = async ({ id, target }: PressParams): Promise<KeyboardEvent> => {
  const event = pressShortcut({ id, ...(target !== undefined && { target }) });
  await act(async () => {
    await Promise.resolve();
  });
  return event;
};

const moveOf = (id: string): Element | null => document.querySelector(`[data-move="${id}"]`);

const lensNow = (): string | null => {
  const { place } = captureLocation({ state: useAppStore.getState() });
  return place.at === 'session' ? place.view.lens : null;
};

describe('the keys of the move in front', () => {
  it('runs the primary verb of the move in front on Enter', async () => {
    seedCentralColumn({ kind: 'finished' });
    await show();
    const move = moveOf(PUSH_BRANCH);
    expect(move?.hasAttribute('data-move-primary')).toBe(true);
    const verbClick = vi.fn();
    move?.querySelector('[data-move-verb]')?.addEventListener('click', verbClick);

    const event = await press({ id: 'list.open' });

    expect(event.defaultPrevented).toBe(true);
    expect(verbClick).toHaveBeenCalledTimes(1);
  });

  it('runs the marked verb on Enter, never a control before it, and declines a disabled one', async () => {
    seedCentralColumn({ kind: 'finished' });
    await show();
    const move = moveOf(PUSH_BRANCH);
    const chipClick = vi.fn();
    const chip = document.createElement('button');
    chip.addEventListener('click', chipClick);
    move?.prepend(chip);
    const verb = move?.querySelector<HTMLButtonElement>('[data-move-verb]') ?? null;
    expect(verb).not.toBeNull();
    const verbClick = vi.fn();
    verb?.addEventListener('click', verbClick);
    verb?.setAttribute('disabled', '');

    const declined = await press({ id: 'list.open' });

    expect(declined.defaultPrevented).toBe(false);
    expect(verbClick).not.toHaveBeenCalled();
    verb?.removeAttribute('disabled');

    await press({ id: 'list.open' });

    expect(chipClick).not.toHaveBeenCalled();
    expect(verbClick).toHaveBeenCalledTimes(1);
    chip.remove();
  });

  it('prints the Enter key on the button of the move in front', async () => {
    seedCentralColumn({ kind: 'finished' });
    await show();
    const verb = screen.getByRole('button', { name: 'Push' });

    fireEvent.mouseEnter(verb);

    const tip = await screen.findByRole('tooltip', undefined, { timeout: 3000 });
    expect(tip.textContent).toContain(shortcutGlyphs('list.open'));
  });

  it('puts a move out of the way on S and brings it back with Undo', async () => {
    seedCentralColumn({ kind: 'finished' });
    await show();
    expect(moveOf(PUSH_BRANCH)).not.toBeNull();

    await press({ id: 'move.notNow' });

    await waitFor(() => expect(moveOf(PUSH_BRANCH)).toBeNull());
    await act(async () => {
      await useAppStore.getState().undoLastOperation({});
    });
    await waitFor(() => expect(moveOf(PUSH_BRANCH)).not.toBeNull());
  });

  it('walks the moves with J and K, then S acts on the move with the focus', async () => {
    seedCentralColumn({ kind: 'mid' });
    await show();

    await press({ id: 'list.next', target: document.body });
    expect(document.activeElement?.closest('[data-move]')).toBe(moveOf(REBASE));
    await press({ id: 'list.previous' });
    expect(document.activeElement?.closest('[data-move]')).toBe(moveOf(REBASE));
    await press({ id: 'list.next' });
    await press({ id: 'move.notNow' });

    await waitFor(() => expect(moveOf(REBASE)).toBeNull());
  });

  it('leaves a question to its tile, which is not a move', async () => {
    seedCentralColumn({ kind: 'mid' });
    await show();

    expect(moveOf(QUESTION)).toBeNull();
    expect(document.querySelector('[data-needs-you-question]')).not.toBeNull();
  });

  it('stays quiet in a text field and in a terminal', async () => {
    seedCentralColumn({ kind: 'finished' });
    await show();
    const field = document.createElement('input');
    const terminal = document.createElement('div');
    terminal.className = 'xterm';
    const terminalInput = document.createElement('textarea');
    terminal.append(terminalInput);
    document.body.append(field, terminal);

    for (const target of [field, terminalInput]) {
      target.focus();
      const notNow = await press({ id: 'move.notNow', target });
      const open = await press({ id: 'list.open', target });
      expect(notNow.defaultPrevented).toBe(false);
      expect(open.defaultPrevented).toBe(false);
    }

    expect(moveOf(PUSH_BRANCH)).not.toBeNull();
    expect(lensNow()).toBeNull();
    field.remove();
    terminal.remove();
  });

  it('leaves a move alone while a page covers the session', async () => {
    seedCentralColumn({ kind: 'finished' });
    await show();
    act(() => {
      useAppStore.getState().openStudio({ studio: { kind: 'guide' } });
    });

    const event = await press({ id: 'move.notNow' });

    expect(event.defaultPrevented).toBe(false);
    expect(moveOf(PUSH_BRANCH)).not.toBeNull();
  });
});
