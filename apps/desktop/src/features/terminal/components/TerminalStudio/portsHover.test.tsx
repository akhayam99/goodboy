// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { SessionId } from '@goodboy/types';
import type { TerminalTab, TerminalTabId } from '../../../../shared/types/terminal';
import { brandedId } from '../../../history/testing/brandedId';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

const { openWebLink } = vi.hoisted(() => ({ openWebLink: vi.fn(async () => undefined) }));

vi.mock('../../../browser/openWebLink', () => ({ openWebLink }));

import { STRIP_FIXTURE } from '../../testing/stripFixture';
import { TerminalTabStrip } from './TerminalTabStrip';
import { TerminalToolbar } from './TerminalToolbar';

const SESSION_ID = brandedId<SessionId>({ value: 'session-1' });

const DEV = {
  id: brandedId<TerminalTabId>({ value: `${SESSION_ID}::t1` }),
  owner: { kind: 'session', sessionId: SESSION_ID },
  title: 'dev',
  cwd: '/work/payments-api',
  status: 'running',
  createdAt: 0,
} satisfies TerminalTab;

const mountPage = () =>
  render(
    <>
      <TerminalToolbar cwd="/work/payments-api" />
      <TerminalTabStrip
        label="payments-api"
        worktree={STRIP_FIXTURE.worktree}
        exits={STRIP_FIXTURE.exits}
        portsByTerminal={new Map([[DEV.id, [5173, 4310]]])}
        tabs={[DEV]}
        selectedId={DEV.id}
        busyIds={new Set([DEV.id])}
        commandOf={() => 'pnpm dev'}
        onSelect={vi.fn()}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        onRename={async () => undefined}
        onNew={vi.fn()}
        isShortcutEnabled
        sessionId={SESSION_ID}
      />
    </>,
  );

afterEach(cleanup);

describe('ports on the Terminal page', () => {
  it('shows a status dot on the tab and no port chip, and lists the ports in the hover card', async () => {
    mountPage();

    screen.getByRole('img', { name: 'Running' });
    expect(screen.queryByRole('button', { name: /^Open localhost:\d+$/ })).toBeNull();

    fireEvent.pointerEnter(screen.getByText('dev'));
    const card = await screen.findByTestId('terminal-tab-card', undefined, { timeout: 2000 });
    within(card).getByText('pnpm dev');
    fireEvent.click(within(card).getByRole('button', { name: 'Open localhost:5173' }));

    await waitFor(() =>
      expect(openWebLink).toHaveBeenCalledWith(
        expect.objectContaining({ sessionId: SESSION_ID, url: 'http://localhost:5173' }),
      ),
    );
    expect(
      within(card)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([':5173', ':4310']);
  });
});
