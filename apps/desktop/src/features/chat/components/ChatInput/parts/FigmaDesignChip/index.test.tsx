// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db/write-context-slot-quietly', async () =>
  (await import('../../../../../../store/storyHarness')).writeContextSlotQuietlyModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { nextSessionId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { FigmaDesignChip } from './index';

const SESSION = nextSessionId();
const URL_ONE = 'https://www.figma.com/design/AcmeFileKey123/Harborline?node-id=12-34';
const UNLINK = 'Unlink the Figma design from this session';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.writeContextSlotQuietly.mockClear();
  useAppStore.setState({
    sessionSlots: { [SESSION]: [{ key: 'figma_frame', value: URL_ONE, enabled: true }] },
  });
});

afterEach(cleanup);

describe('FigmaDesignChip', () => {
  it('shows nothing while no design is linked', () => {
    useAppStore.setState({ sessionSlots: { [SESSION]: [] } });
    render(<FigmaDesignChip sessionId={SESSION} />);
    expect(screen.queryByTestId('figma-design-chip')).toBeNull();
  });

  it('names the linked design without showing its id', () => {
    render(<FigmaDesignChip sessionId={SESSION} />);
    const chip = screen.getByTestId('figma-design-chip');
    expect(chip.textContent).toContain('Figma design');
    expect(chip.textContent).not.toContain('12-34');
  });

  it('unlinks the design from its session only when the button is pressed', async () => {
    render(<FigmaDesignChip sessionId={SESSION} />);
    expect(storySpies.writeContextSlotQuietly).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: UNLINK }));

    await waitFor(() => expect(screen.queryByTestId('figma-design-chip')).toBeNull());
    expect(storySpies.writeContextSlotQuietly).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION, value: null }),
    );
  });

  it('keeps the chip, shows why unlinking failed and lets the person try again', async () => {
    storySpies.writeContextSlotQuietly.mockRejectedValueOnce(new Error('the ledger is locked'));
    render(<FigmaDesignChip sessionId={SESSION} />);
    fireEvent.click(screen.getByRole('button', { name: UNLINK }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain("Couldn't save the Figma link.");
    screen.getByTestId('figma-design-chip');
    const remove = screen.getByRole('button', { name: UNLINK });
    expect(remove).toHaveProperty('disabled', false);

    fireEvent.click(remove);
    await waitFor(() => expect(screen.queryByTestId('figma-design-chip')).toBeNull());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('drops the answer of a write that finishes after the composer moved to another session', async () => {
    const OTHER = nextSessionId();
    useAppStore.setState({
      sessionSlots: {
        [SESSION]: [{ key: 'figma_frame', value: URL_ONE, enabled: true }],
        [OTHER]: [{ key: 'figma_frame', value: URL_ONE, enabled: true }],
      },
    });
    let fail: (error: Error) => void = () => undefined;
    storySpies.writeContextSlotQuietly.mockImplementationOnce(
      () =>
        new Promise<never>((_, reject) => {
          fail = reject;
        }),
    );
    const view = render(<FigmaDesignChip sessionId={SESSION} />);
    fireEvent.click(screen.getByRole('button', { name: UNLINK }));
    view.rerender(<FigmaDesignChip sessionId={OTHER} />);
    fail(new Error('the ledger is locked'));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: UNLINK })).toHaveProperty('disabled', false),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: 'figma_frame', value: URL_ONE, enabled: true },
    ]);
  });
});
