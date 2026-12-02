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

import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { useState } from 'react';
import { ErrorBoundary } from '@goodboy/ui';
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

type Props = {
  readonly onBreak: (breakNow: () => void) => void;
};

const Broken = (): null => {
  throw new Error('northwind header render failed');
};

const ShellWithHeader = ({ onBreak }: Props) => {
  const [hasFailed, setHasFailed] = useState(false);
  useHeaderPresence({ isShown: true });
  onBreak(() => setHasFailed(true));
  return hasFailed ? <Broken /> : <div>header</div>;
};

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

  it('tells the chip the header is gone when the shell unmounts', async () => {
    const view = mount(true);
    await act(async () => undefined);
    view.unmount();
    await act(async () => undefined);

    expect(told()).toEqual([{ isShown: true }, { isShown: false }]);
  });

  it('tells the chip the header is gone when the crash screen replaces the app', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let breakNow: () => void = () => undefined;
    render(
      <ErrorBoundary renderFallback={() => <div>crash report</div>}>
        <ShellWithHeader
          onBreak={(next) => {
            breakNow = next;
          }}
        />
      </ErrorBoundary>,
    );
    await act(async () => undefined);
    expect(told()).toEqual([{ isShown: true }]);

    await act(async () => {
      breakNow();
    });

    screen.getByText('crash report');
    expect(screen.queryByText('header')).toBeNull();
    expect(told()).toEqual([{ isShown: true }, { isShown: false }]);
    consoleError.mockRestore();
  });

  it('never speaks for a window that is not the main one', async () => {
    inWindow({ label: 'win-northwind' });
    mount(true);
    await act(async () => undefined);

    expect(told()).toEqual([]);
  });
});
