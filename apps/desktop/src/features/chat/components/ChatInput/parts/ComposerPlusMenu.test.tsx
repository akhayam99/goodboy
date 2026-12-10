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
import { ComposerPlusMenu } from './ComposerPlusMenu';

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

describe('ComposerPlusMenu', () => {
  it('shows the prefix next to each menu entry, so the syntax is learned here', () => {
    render(<ComposerPlusMenu onAttachFiles={vi.fn()} onInsertPrefix={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    screen.getByText('Run a script');
    screen.getByText('$');
    screen.getByText('Attach files');
    expect(screen.queryByText('Message an agent')).toBeNull();
    expect(screen.queryByText('@')).toBeNull();
  });

  it('calls onAttachFiles and closes when that entry is picked', () => {
    const onAttachFiles = vi.fn();
    render(<ComposerPlusMenu onAttachFiles={onAttachFiles} onInsertPrefix={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    fireEvent.click(screen.getByText('Attach files'));
    expect(onAttachFiles).toHaveBeenCalledOnce();
    expect(screen.queryByText('Attach files')).toBeNull();
  });

  it('inserts the prefix symbol when a prefix entry is picked', () => {
    const onInsertPrefix = vi.fn();
    render(<ComposerPlusMenu onAttachFiles={vi.fn()} onInsertPrefix={onInsertPrefix} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    fireEvent.click(screen.getByText('Run a script'));
    expect(onInsertPrefix).toHaveBeenCalledWith('$');
  });

  it('opens on the first entry and moves with the arrow keys', () => {
    render(<ComposerPlusMenu onAttachFiles={vi.fn()} onInsertPrefix={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    const menu = screen.getByRole('menu', { name: 'Composer actions' });

    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Attach files' }));
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement?.getAttribute('data-menu-label')).not.toBe('Attach files');
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'Composer actions' })).toBeNull();
  });

  it('disables the trigger when the composer is blocked', () => {
    render(<ComposerPlusMenu onAttachFiles={vi.fn()} onInsertPrefix={vi.fn()} disabled />);
    expect(screen.getByRole('button', { name: 'Add to message' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('offers no Figma entry when the composer has no session', () => {
    render(<ComposerPlusMenu onAttachFiles={vi.fn()} onInsertPrefix={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    expect(screen.queryByText('Add Figma design')).toBeNull();
  });

  const openFigmaField = () => {
    render(
      <ComposerPlusMenu
        onAttachFiles={vi.fn()}
        onInsertPrefix={vi.fn()}
        figmaSessionId={SESSION}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add to message' }));
    fireEvent.click(screen.getByText('Add Figma design'));
  };

  it('shows the link field inside the same menu when Add Figma design is picked', () => {
    openFigmaField();
    screen.getByLabelText('Figma frame link');
    expect(screen.queryByRole('menu', { name: 'Composer actions' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    screen.getByRole('menuitem', { name: 'Attach files' });
  });

  it('links a pasted frame to the named session and closes the menu', async () => {
    openFigmaField();
    fireEvent.change(screen.getByLabelText('Figma frame link'), {
      target: { value: `${URL_ONE}&t=abc` },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Link design' }));

    await waitFor(() => expect(screen.queryByLabelText('Figma frame link')).toBeNull());
    expect(storySpies.writeContextSlotQuietly).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION, value: URL_ONE }),
    );
    expect(useAppStore.getState().sessionSlots[SESSION]).toEqual([
      { key: 'figma_frame', value: URL_ONE, enabled: true },
    ]);
  });

  it('refuses a link that is not a Figma frame, keeps what was typed and writes nothing', async () => {
    openFigmaField();
    const wrong = 'https://example.test/design/AcmeFileKey123/x?node-id=1-2';
    fireEvent.change(screen.getByLabelText('Figma frame link'), { target: { value: wrong } });
    fireEvent.click(screen.getByRole('button', { name: 'Link design' }));

    await screen.findByText('Only figma.com links can be linked.');
    expect(screen.getByLabelText('Figma frame link')).toHaveProperty('value', wrong);
    expect(storySpies.writeContextSlotQuietly).not.toHaveBeenCalled();
  });

  it('keeps the field and the old state and shows the error when the write fails', async () => {
    openFigmaField();
    storySpies.writeContextSlotQuietly.mockRejectedValueOnce(new Error('the ledger is locked'));
    fireEvent.change(screen.getByLabelText('Figma frame link'), { target: { value: URL_ONE } });
    fireEvent.click(screen.getByRole('button', { name: 'Link design' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain("Couldn't save the Figma link.");
    expect(screen.getByLabelText('Figma frame link')).toHaveProperty('value', URL_ONE);
    expect(useAppStore.getState().sessionSlots[SESSION] ?? []).toEqual([]);
  });
});
