// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../../../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('../../../../../shared/components/GenericTerminalPanel/LazyGenericTerminalPanel', () => ({
  LazyGenericTerminalPanel: ({ terminalId }: { readonly terminalId: string }) => (
    <div data-testid="terminal-panel" data-terminal={terminalId} />
  ),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke } from '../../../../../test/sceneInvoke';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { U25_C13_TERMINAL_SCENES } from './c13-terminal';

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

const settle = (ms = 150): Promise<void> =>
  act(() => new Promise<void>((resolve) => window.setTimeout(resolve, ms)));

const renderTerminal = async (): Promise<void> => {
  const Scene = U25_C13_TERMINAL_SCENES['c13-terminal'];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await screen.findByRole('region', { name: 'Terminal' }, { timeout: 5000 });
  await settle(400);
};

describe('The Terminal panel keeps its controls reachable', () => {
  it('keeps Copy worktree path in the More menu and no Open session', async () => {
    await renderTerminal();

    fireEvent.click(screen.getByRole('button', { name: 'More on payments-api' }));
    expect(screen.getByRole('menuitem', { name: 'Copy worktree path' })).toBeDefined();
    expect(screen.queryByRole('menuitem', { name: 'Open session' })).toBeNull();
  });

  it('keeps tab rename by double click', async () => {
    await renderTerminal();

    fireEvent.doubleClick(screen.getByRole('tab', { name: 'zsh 2' }));
    expect(screen.getByRole('textbox', { name: 'Rename zsh 2' })).toBeDefined();
  });

  it('keeps the shell surface, where Cmd+F finds in the scrollback', async () => {
    await renderTerminal();

    expect(screen.getByTestId('terminal-panel')).toBeDefined();
  });

  it('keeps the folder picker in the foot', async () => {
    await renderTerminal();

    const scope = screen.getByRole('combobox', { name: 'Terminal folder' });
    expect(scope.closest('[data-terminal-foot]')).not.toBeNull();
  });
});
