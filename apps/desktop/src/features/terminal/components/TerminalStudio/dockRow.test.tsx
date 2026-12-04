// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { SessionId } from '@goodboy/types';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import { tooltipTextOf } from '../../../../__tests__/helpers/tooltip';
import { brandedId } from '../../../history/testing/brandedId';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

const dockTerminalPage = vi.fn();
const dockEmptyTerminalPage = vi.fn();

vi.mock('../../dockTerminalPage', () => ({
  dockTerminalPage: (params: unknown) => dockTerminalPage(params),
}));
vi.mock('../../dockEmptyTerminalPage', () => ({
  dockEmptyTerminalPage: (params: unknown) => dockEmptyTerminalPage(params),
}));
const portsByTerminal = new Map<string, ReadonlyArray<number>>();

vi.mock('../../../monitoring/useTerminalPorts', () => ({
  useTerminalPorts: () => portsByTerminal,
}));

import { DockTerminalButton } from './DockTerminalButton';
import { TerminalTabStrip } from './TerminalTabStrip';

const SESSION_ID = brandedId<SessionId>({ value: 'session-1' });

const TAB = {
  id: brandedId<TerminalTabId>({ value: `${SESSION_ID}::t1` }),
  owner: { kind: 'session', sessionId: SESSION_ID },
  title: 'pnpm dev',
  cwd: '/work/payments-api',
  status: 'running',
  createdAt: 0,
} satisfies TerminalTab;

afterEach(() => {
  portsByTerminal.clear();
  cleanup();
  vi.clearAllMocks();
});

describe('the terminal row', () => {
  it('says Show beside the page on the dock button', () => {
    render(<DockTerminalButton selected={TAB} />);

    expect(tooltipTextOf({ element: screen.getByRole('button', { name: 'Show beside' }) })).toBe(
      'Show beside the page',
    );
  });

  it('docks the selected terminal', () => {
    render(<DockTerminalButton selected={TAB} />);

    fireEvent.click(screen.getByRole('button', { name: 'Show beside' }));

    expect(dockTerminalPage).toHaveBeenCalledWith({ terminalId: TAB.id, sessionId: SESSION_ID });
    expect(dockEmptyTerminalPage).not.toHaveBeenCalled();
  });

  it('docks the empty page when no terminal is open', () => {
    render(<DockTerminalButton selected={null} />);

    fireEvent.click(screen.getByRole('button', { name: 'Show beside' }));

    expect(dockEmptyTerminalPage).toHaveBeenCalledWith({});
    expect(dockTerminalPage).not.toHaveBeenCalled();
  });

  it('shows each port inside the tab that runs it', () => {
    const other = {
      ...TAB,
      id: brandedId<TerminalTabId>({ value: `${SESSION_ID}::t2` }),
      title: 'zsh',
    } satisfies TerminalTab;
    portsByTerminal.set(TAB.id, [5173]);
    const { container } = render(
      <TerminalTabStrip
        label="payments-api"
        tabs={[TAB, other]}
        selectedId={other.id}
        busyIds={new Set<string>()}
        commandOf={() => null}
        onSelect={vi.fn()}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        onRename={async () => undefined}
        onNew={vi.fn()}
      />,
    );

    const port = screen.getByRole('button', { name: 'Open localhost:5173' });

    expect(container.querySelector(`[data-terminal-tab="${TAB.id}"]`)?.contains(port)).toBe(true);
    expect(container.querySelector(`[data-terminal-tab="${other.id}"]`)?.contains(port)).toBe(
      false,
    );
  });
});
