import { expect } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { selectOpenDrawer } from '../../../store/slices/drawer/selectOpenDrawer';
import userEvent from '@testing-library/user-event';
import { pressShortcut } from '../../helpers/pressKey';
import { type Row, WAIT, settle, useAppStore } from './harness';

const toolButton = (): Promise<HTMLElement> => screen.findByTestId('pane-toggle-terminal');

const sidePanel = (): HTMLElement => screen.getByRole('complementary', { name: 'Side panel' });

const searchInput = (): Promise<HTMLElement> =>
  screen.findByRole('combobox', { name: /search/i }, WAIT);

const escapeInSearch = async (): Promise<void> => {
  (await searchInput()).focus();
  await userEvent.keyboard('{Escape}');
  await settle();
};

const openTerminalThenPalette = async (): Promise<void> => {
  const tool = await toolButton();
  tool.focus();
  pressShortcut({ id: 'terminal.studio' });
  await settle();
  await waitFor(() => {
    expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('terminal');
  }, WAIT);
  pressShortcut({ id: 'palette.open' });
  await settle();
  await searchInput();
};

const expectTerminalStillOpen = (): void => {
  expect(selectOpenDrawer(useAppStore.getState())?.kind).toBe('terminal');
  expect(sidePanel().getAttribute('data-drawer-mode')).not.toBe('closed');
};

const expectPaletteGone = async (): Promise<void> => {
  await waitFor(() => {
    expect(screen.queryByRole('combobox', { name: /search/i })).toBeNull();
  }, WAIT);
};

export const LAYERS_ROWS: ReadonlyArray<Row> = [
  {
    name: 'terminal under the palette: Esc in the search box closes only the palette',
    covers: ['key:terminal.studio', 'key:palette.open', 'layers:palette-over-ask'],
    open: openTerminalThenPalette,
    lands: async () => {
      await escapeInSearch();
      await expectPaletteGone();
      expectTerminalStillOpen();
    },
  },
  {
    name: 'terminal under the palette: focus after Esc is on the page body today, not the panel',
    covers: ['layers:palette-focus-return'],
    open: async () => {
      await openTerminalThenPalette();
      const [option] = await screen.findAllByRole('option', {}, WAIT);
      expect(option).toBeDefined();
      fireEvent.mouseEnter(option ?? document.body);
      await settle();
      await escapeInSearch();
      await expectPaletteGone();
    },
    lands: async () => {
      expectTerminalStillOpen();
      expect(document.activeElement).toBe(document.body);
      expect(sidePanel().contains(document.activeElement)).toBe(false);
    },
  },
  {
    name: 'terminal under the palette: a second Esc closes the drawer',
    covers: ['layers:esc-twice'],
    open: async () => {
      await openTerminalThenPalette();
      await escapeInSearch();
      await expectPaletteGone();
    },
    lands: async () => {
      await userEvent.keyboard('{Escape}');
      await settle();
      await waitFor(() => {
        expect(selectOpenDrawer(useAppStore.getState())).toBeNull();
      }, WAIT);
    },
  },
];
