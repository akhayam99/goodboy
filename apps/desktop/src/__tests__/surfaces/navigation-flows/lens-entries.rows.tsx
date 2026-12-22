import {
  CRUMB_ROWS,
  LENS_ROWS,
  type Row,
  both,
  lens,
  openCrumb,
  openPalette,
  settle,
} from './harness';

export const LENS_ENTRY_ROWS: ReadonlyArray<Row> = [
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
