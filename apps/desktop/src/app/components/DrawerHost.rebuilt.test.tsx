// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/components/GenericTerminalPanel', async () => {
  const { useIsDockRebuilt } = await import('@goodboy/ui');
  return {
    GenericTerminalPanel: () => (
      <p>{useIsDockRebuilt() ? 'Shell leaves the keys' : 'Shell takes the keys'}</p>
    ),
  };
});

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { brandId, type SessionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { DockCellContext, DockPanelHostContext } from '@goodboy/ui';
import { brandedId } from '../../features/history/testing/brandedId';
import { ToastProvider } from '../../shared/components/Toast';
import type { TerminalTabId } from '../../shared/types/terminal';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../store/storyHarness';
import { DrawerHost } from './DrawerHost';

const SESSION = aSession({ id: brandId<SessionId>({ value: 'session-harborline' }) });
const TERMINAL = brandedId<TerminalTabId>({ value: `${SESSION.id}::t1` });
const LAZY_DRAWER_TIMEOUT_MS = 10_000;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation(() => new Promise<never>(() => undefined));
});

type Props = {
  readonly isHandedOver: boolean;
};

const Dock = ({ isHandedOver }: Props) => (
  <ToastProvider>
    <button type="button">Mail</button>
    <DockPanelHostContext.Provider
      value={{
        placesOf: undefined,
        isYielded: false,
        isMaximized: false,
        isHandedOver,
        onMove: undefined,
        onMaximize: undefined,
        onRestore: undefined,
      }}
    >
      <DockCellContext.Provider value="terminal">
        <DrawerHost />
      </DockCellContext.Provider>
    </DockPanelHostContext.Provider>
  </ToastProvider>
);

const openTerminal = () => {
  useAppStore.setState({
    sessions: [SESSION],
    currentSessionId: SESSION.id,
    terminalTabs: {
      [SESSION.id]: [
        {
          id: TERMINAL,
          owner: { kind: 'session', sessionId: SESSION.id },
          title: 'payments-api',
          cwd: '/mock/payments-api',
          status: 'running',
          createdAt: 0,
        },
      ],
    },
  });
  useAppStore
    .getState()
    .openDrawer({ kind: 'terminal', sessionId: SESSION.id, payload: { terminalId: TERMINAL } });
};

describe('a dock built again before its terminal has loaded', () => {
  afterEach(cleanup);

  it('leaves the keys on the page when the terminal comes late', async () => {
    openTerminal();
    const { rerender } = render(<Dock isHandedOver />);
    const place = screen.getByRole('button', { name: 'Mail' });
    place.focus();
    screen.getByText('Opening the terminal');
    rerender(<Dock isHandedOver={false} />);

    await screen.findByText(/^Shell/, {}, { timeout: LAZY_DRAWER_TIMEOUT_MS });

    screen.getByText('Shell leaves the keys');
    expect(document.activeElement).toBe(place);
  });

  it('gives the keys to a terminal a person opens', async () => {
    openTerminal();
    render(<Dock isHandedOver={false} />);

    await screen.findByText('Shell takes the keys', {}, { timeout: LAZY_DRAWER_TIMEOUT_MS });

    expect(screen.getByRole('region').contains(document.activeElement)).toBe(true);
  });

  it('gives the keys to the next terminal a person opens in that dock', async () => {
    openTerminal();
    const { rerender } = render(<Dock isHandedOver />);
    rerender(<Dock isHandedOver={false} />);
    await screen.findByText('Shell leaves the keys', {}, { timeout: LAZY_DRAWER_TIMEOUT_MS });
    const second = brandedId<TerminalTabId>({ value: `${SESSION.id}::t2` });

    act(() => {
      const state = useAppStore.getState();
      const [first] = state.terminalTabs[SESSION.id] ?? [];
      if (first === undefined) {
        return;
      }
      useAppStore.setState({
        terminalTabs: { [SESSION.id]: [first, { ...first, id: second }] },
      });
      state.openDrawer({
        kind: 'terminal',
        sessionId: SESSION.id,
        payload: { terminalId: second },
      });
    });

    await screen.findByText('Shell takes the keys');
  });
});
