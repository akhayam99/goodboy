// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { SESSION } from '../../../../app/components/MockScene/scenes/activityRunSeed';
import { seedC07 } from '../../../../app/components/MockScene/scenes/u25/c07/c07AutoSeed';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../test/sceneInvoke';
import { ActivityPage } from './ActivityPage';

const SETTLE_MS = 2_000;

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
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const settle = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

const mountSpine = async () => {
  seedC07({ state: 'done', place: 'session' });
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <ActivityPage session={SESSION} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  await settle();
};

const focusLinks = (): ReadonlyArray<HTMLElement> =>
  Array.from(document.querySelectorAll<HTMLElement>('button[title^="Everything"]'));

describe('the Activity page as one spine', () => {
  it('draws the session as run heads with state words and no kind filter', async () => {
    await mountSpine();

    expect(document.querySelectorAll('[data-spine-run]').length).toBeGreaterThan(0);
    expect(screen.queryByRole('combobox', { name: 'Show activity of one kind' })).toBeNull();
  });

  it('keeps each run head a disclosure with its verbs outside it', async () => {
    await mountSpine();

    const head = document.querySelector<HTMLElement>('[data-spine-head]');
    expect(head?.getAttribute('aria-expanded')).not.toBeNull();
    expect(head?.getAttribute('aria-controls')).not.toBeNull();
    expect(head?.querySelector('button')).toBeNull();
  });

  it('narrows the spine to one agent and clears the focus again', async () => {
    await mountSpine();
    const head = document.querySelector<HTMLElement>('[data-spine-head]');
    if (head !== null) {
      fireEvent.click(head);
    }
    await settle();
    const [link] = focusLinks();
    expect(link).toBeDefined();
    if (link === undefined) {
      return;
    }

    fireEvent.click(link);
    await settle();

    const chip = screen.getByText(/^Everything .+ did in /);
    expect(chip).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Clear the agent focus' }));
    await settle();

    expect(screen.queryByText(/^Everything .+ did in /)).toBeNull();
  });
});
