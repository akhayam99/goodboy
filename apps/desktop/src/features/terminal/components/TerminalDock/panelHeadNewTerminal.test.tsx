// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, describe, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DockCellContext } from '@goodboy/ui';
import { STORE_IMPORT_TIMEOUT_MS, importStore } from '../../../../store/storyHarness';

let TerminalDockHead: typeof import('./TerminalDockHead').TerminalDockHead;

beforeAll(async () => {
  await importStore();
  ({ TerminalDockHead } = await import('./TerminalDockHead'));
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(cleanup);

describe('the Terminal panel head', () => {
  it.each(['terminal', 'terminal:2', 'terminal:3'])('offers a new terminal in %s', (key) => {
    render(
      <DockCellContext.Provider value={key}>
        <TerminalDockHead />
      </DockCellContext.Provider>,
    );

    screen.getByRole('button', { name: 'New terminal' });
  });
});
