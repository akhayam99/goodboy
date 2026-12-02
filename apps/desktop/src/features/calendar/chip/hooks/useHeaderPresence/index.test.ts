// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStorySpies,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
} from '../../../../../store/storyHarness';
import { useHeaderPresence } from '.';

type WindowParams = {
  readonly label: string;
};

const inWindow = ({ label }: WindowParams): void => {
  Object.defineProperty(window, '__TAURI_INTERNALS__', {
    configurable: true,
    value: {
      metadata: {
        currentWindow: { label },
        currentWebview: { label, windowLabel: label },
      },
    },
  });
};

const told = (): ReadonlyArray<unknown> =>
  storySpies.tauriInvoke.mock.calls
    .filter((call) => call[0] === 'calendar_chip_header')
    .map((call) => call[1]);

const mount = (isShown: boolean) =>
  renderHook((props: { readonly isShown: boolean }) => useHeaderPresence(props), {
    initialProps: { isShown },
  });

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  resetStorySpies();
  await resetStoryStore();
  stubStoryInvoke({ calendar_chip_header: null });
  inWindow({ label: 'main' });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

describe('useHeaderPresence', () => {
  it('tells the chip there is no header on the boot screen', async () => {
    mount(false);
    await act(async () => undefined);

    expect(told()).toEqual([{ isShown: false }]);
  });

  it('tells the chip there is no header on the launcher, after the workspace closes', async () => {
    const view = mount(true);
    await act(async () => undefined);
    view.rerender({ isShown: false });
    await act(async () => undefined);

    expect(told()).toEqual([{ isShown: true }, { isShown: false }]);
  });

  it('tells the chip the header is back once a workspace opens', async () => {
    const view = mount(false);
    await act(async () => undefined);
    view.rerender({ isShown: true });
    await act(async () => undefined);

    expect(told()).toEqual([{ isShown: false }, { isShown: true }]);
  });

  it('never speaks for a window that is not the main one', async () => {
    inWindow({ label: 'win-northwind' });
    mount(true);
    await act(async () => undefined);

    expect(told()).toEqual([]);
  });
});
