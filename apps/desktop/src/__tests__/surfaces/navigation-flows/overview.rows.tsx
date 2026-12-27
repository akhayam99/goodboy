import { expect } from 'vitest';
import { screen, within } from '@testing-library/react';
import { type SessionId } from '@goodboy/types';
import { openQuestionFor } from '../../../features/workspace/testing/sessionColumn';
import {
  type Row,
  WAIT,
  click,
  lens,
  openPalette,
  settle,
  useAppStore,
  archiveSession,
} from './harness';

export const OVERVIEW_ROWS: ReadonlyArray<Row> = [
  {
    name: 'overview: a waiting question is answered from its row on the board only',
    covers: ['overview:needs-you-only'],
    open: async (ctx) => {
      useAppStore.setState({
        sessionOpenQuestions: {
          [ctx.sessionId]: [openQuestionFor({ sessionId: ctx.sessionId as SessionId })],
        },
      });
      await settle();
    },
    lands: async (ctx) => {
      await screen.findByRole('region', { name: 'Branches' }, WAIT);
      const board = document.querySelector<HTMLElement>('[data-central-column]');
      if (board === null) {
        throw new Error('the overview has no column');
      }
      const fields = screen.getAllByRole('textbox', { name: 'Your own answer' });
      expect(fields).toHaveLength(1);
      expect(board.contains(fields[0] ?? null)).toBe(true);
      await click(within(board).getByRole('button', { name: 'Let an agent decide' }));

      await lens(null)(ctx);
    },
  },
  {
    name: 'palette: Open activity opens the Activity page under the Overview',
    covers: ['palette:Open activity'],
    open: () => openPalette(/^Open activity/, 'open activity'),
    lands: async () => {
      expect(await screen.findByRole('region', { name: 'Log entries' }, WAIT)).toBeDefined();
      expect(await screen.findByRole('button', { name: 'Back to Overview' }, WAIT)).toBeDefined();
    },
  },
  {
    name: 'overview: an archived session keeps the board with Restore in the header',
    covers: ['overview:archived-done-only'],
    open: async ({ sessionId }) => {
      archiveSession({ sessionId });
      await settle();
    },
    lands: async () => {
      expect(await screen.findByRole('button', { name: 'Restore' }, WAIT)).toBeDefined();
      expect(screen.queryByRole('region', { name: 'Done' })).toBeNull();
      expect(document.querySelector('[data-overview-card]')).toBeNull();
    },
  },
];
