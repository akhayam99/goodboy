// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db/write-context-slot-quietly', async () =>
  (await import('../../../../../store/storyHarness')).writeContextSlotQuietlyModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { nextSessionId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { FigmaFrameChip } from './index';

const SESSION = nextSessionId();
const URL_ONE = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.writeContextSlotQuietly.mockClear();
});

afterEach(cleanup);

describe('FigmaFrameChip', () => {
  it('links a pasted frame to its session and shows the chip', async () => {
    render(<FigmaFrameChip sessionId={SESSION} />);
    fireEvent.click(screen.getByRole('button', { name: 'Link a Figma frame to this session' }));
    fireEvent.change(await screen.findByLabelText('Figma frame link'), {
      target: { value: `${URL_ONE}&t=abc` },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Link frame' }));

    await screen.findByTestId('figma-frame-chip');
    expect(storySpies.writeContextSlotQuietly).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION, value: URL_ONE }),
    );
  });

  it('refuses a link that is not a Figma frame and writes nothing', async () => {
    render(<FigmaFrameChip sessionId={SESSION} />);
    fireEvent.click(screen.getByRole('button', { name: 'Link a Figma frame to this session' }));
    fireEvent.change(await screen.findByLabelText('Figma frame link'), {
      target: { value: 'https://example.test/design/AcmeFileKey123/x?node-id=1-2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Link frame' }));

    await screen.findByText('Only figma.com links can be linked.');
    expect(storySpies.writeContextSlotQuietly).not.toHaveBeenCalled();
  });

  it('removes the link from its session', async () => {
    useAppStore.setState({
      sessionSlots: { [SESSION]: [{ key: 'figma_frame', value: URL_ONE, enabled: true }] },
    });
    render(<FigmaFrameChip sessionId={SESSION} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove the linked Figma frame' }));

    await waitFor(() => expect(screen.queryByTestId('figma-frame-chip')).toBeNull());
    expect(storySpies.writeContextSlotQuietly).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION, value: null }),
    );
  });

  it('shows why removing the link failed and lets the person try again', async () => {
    useAppStore.setState({
      sessionSlots: { [SESSION]: [{ key: 'figma_frame', value: URL_ONE, enabled: true }] },
    });
    storySpies.writeContextSlotQuietly.mockRejectedValueOnce(new Error('the ledger is locked'));
    render(<FigmaFrameChip sessionId={SESSION} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove the linked Figma frame' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain("Couldn't save the Figma link.");
    screen.getByTestId('figma-frame-chip');
    const remove = screen.getByRole('button', { name: 'Remove the linked Figma frame' });
    expect(remove).toHaveProperty('disabled', false);

    fireEvent.click(remove);
    await waitFor(() => expect(screen.queryByTestId('figma-frame-chip')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
