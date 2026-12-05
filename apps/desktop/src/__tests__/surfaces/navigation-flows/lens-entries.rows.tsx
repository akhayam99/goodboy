import { expect } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import {
  type Ctx,
  branchTab,
  changesTab,
  CRUMB_ROWS,
  LENS_ROWS,
  type Row,
  WAIT,
  both,
  click,
  clickButton,
  heading,
  lens,
  openCrumb,
  openObjectMenu,
  openPalette,
  runMenuItem,
  settle,
  useAppStore,
} from './harness';

const sessionRow = async (ctx: Ctx): Promise<Element> => {
  await waitFor(
    () => expect(document.querySelector(`[data-select-id="${ctx.sessionId}"]`)).not.toBeNull(),
    WAIT,
  );
  return document.querySelector(`[data-select-id="${ctx.sessionId}"]`) as Element;
};

const RIGHT_CLICK_SESSION_ROWS: ReadonlyArray<{
  readonly label: string;
  readonly lens: string | null;
  readonly lands: (ctx: Ctx) => Promise<void>;
}> = [
  { label: 'Review', lens: 'branch', lands: branchTab('comments') },
  { label: 'Changes', lens: 'branch', lands: changesTab },
];

export const LENS_ENTRY_ROWS: ReadonlyArray<Row> = [
  ...RIGHT_CLICK_SESSION_ROWS.map((row): Row => ({
    name: `right click sidebar session: ${row.label}`,
    covers: ['navigate', `rightclick:session:${row.label}`],
    open: async (ctx) => {
      await openObjectMenu(await sessionRow(ctx));
      await runMenuItem(new RegExp(`^${row.label}`));
    },
    lands: both(lens(row.lens), row.lands),
  })),
  {
    name: 'right click board card: Open, Overview',
    covers: ['navigate', 'rightclick:session:Open'],
    open: async (ctx) => {
      await clickButton(/^Board/);
      await settle();
      await openObjectMenu(await sessionRow(ctx));
      await runMenuItem(/^Overview$/);
    },
    lands: lens(null),
  },
  ...CRUMB_ROWS.map((row): Row => ({
    name: `session level page: ${row.label}${row.note === undefined ? '' : `, ${row.note}`}`,
    covers: ['navigate', `crumb:${row.label}`, `lens:${row.lens ?? 'overview'}`],
    ...(row.seed !== undefined && { seed: row.seed }),
    open: async (ctx) => {
      row.beforeOpen?.(ctx);
      await settle();
      await openCrumb(new RegExp(`^${row.label}`));
    },
    lands: both(lens(row.lens), row.lands),
  })),
  ...LENS_ROWS.map((row): Row => ({
    name: `palette: Open ${row.label}${row.note === undefined ? '' : `, ${row.note}`}`,
    covers: ['navigate', `palette:Open ${row.label}`],
    ...(row.seed !== undefined && { seed: row.seed }),
    open: () => openPalette(new RegExp(`^Open ${row.label}$`, 'i'), `Open ${row.label}`),
    lands: both(lens(row.lens), row.lands),
  })),
];
