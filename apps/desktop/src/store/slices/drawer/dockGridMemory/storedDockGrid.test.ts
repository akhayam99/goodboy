import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import type { TerminalTabId } from '../../../../shared/types/terminal';
import { EMPTY_DRAWER_GRID, type DrawerGrid } from '../state';
import { parseStoredDockGrid, storedDockGridOf } from './storedDockGrid';

const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });

const GRID: DrawerGrid = {
  columns: [
    [
      { kind: 'browser', sessionId: SESSION, payload: null },
      {
        kind: 'terminal',
        sessionId: null,
        payload: { terminalId: brandId<TerminalTabId>({ value: 'tab-harborline-dev' }) },
      },
    ],
    [{ kind: 'monitoring', sessionId: null, payload: null }],
  ],
  used: ['monitoring', 'browser', 'terminal'],
  focus: { at: 'tool', kind: 'terminal' },
  widths: { browser: 760, monitoring: 420 },
  splits: { 'browser/terminal': 0.64 },
};

type RawParams = {
  readonly value: unknown;
};

const raw = ({ value }: RawParams): string => JSON.stringify(value);

describe('the dock grid as the session stores it', () => {
  it('reads back the panels, the columns, the widths and the focus it wrote', () => {
    expect(parseStoredDockGrid({ raw: storedDockGridOf({ grid: GRID }) })).toEqual(GRID);
    expect(parseStoredDockGrid({ raw: storedDockGridOf({ grid: EMPTY_DRAWER_GRID }) })).toEqual(
      EMPTY_DRAWER_GRID,
    );
  });

  it('reads and writes every tool, Monitoring and Ask included', () => {
    const grid: DrawerGrid = {
      ...EMPTY_DRAWER_GRID,
      columns: [
        [
          {
            kind: 'terminal',
            sessionId: null,
            payload: { terminalId: brandId<TerminalTabId>({ value: 'tab-1' }) },
          },
        ],
        [{ kind: 'browser', sessionId: null, payload: null }],
        [{ kind: 'monitoring', sessionId: null, payload: null }],
        [{ kind: 'ask', sessionId: SESSION, payload: null }],
      ],
      used: ['terminal', 'browser', 'monitoring', 'ask'],
      focus: { at: 'tool', kind: 'ask' },
      widths: { ask: 480 },
    };

    expect(parseStoredDockGrid({ raw: storedDockGridOf({ grid }) })).toEqual(grid);
  });

  it('keeps the pull request panel and its focus in the saved row', () => {
    const grid: DrawerGrid = {
      ...GRID,
      columns: [
        ...GRID.columns,
        [
          {
            kind: 'pull-request',
            sessionId: SESSION,
            payload: { mountId: brandId<MountId>({ value: 'mount-ledger-core' }) },
          },
        ],
      ],
      used: [...GRID.used, 'pull-request'],
      focus: { at: 'tool', kind: 'pull-request' },
    };

    expect(parseStoredDockGrid({ raw: storedDockGridOf({ grid }) })).toEqual(grid);
  });

  it('writes no face and no detail, and still reads a row an older build saved with them', () => {
    expect(JSON.parse(storedDockGridOf({ grid: GRID }))).not.toHaveProperty('face');
    const older = JSON.stringify({ ...JSON.parse(storedDockGridOf({ grid: GRID })), face: 'desk' });

    expect(parseStoredDockGrid({ raw: older })).toEqual(GRID);
  });

  it.each([
    ['text that is not JSON', 'terminal'],
    ['a version it does not know', raw({ value: { version: 4, columns: [] } })],
    [
      'a version 1 row, which is no longer read',
      raw({
        value: { version: 1, columns: [[{ kind: 'browser', sessionId: null, payload: null }]] },
      }),
    ],
    [
      'a panel that is not a tool',
      raw({ value: { version: 3, columns: [[{ kind: 'conversation' }]] } }),
    ],
    [
      'an Ask without its session',
      raw({ value: { version: 3, columns: [[{ kind: 'ask', sessionId: null, payload: null }]] } }),
    ],
    [
      'a Terminal without its tab',
      raw({ value: { version: 3, columns: [[{ kind: 'terminal', sessionId: null }]] } }),
    ],
    [
      'the same tool twice',
      raw({
        value: {
          version: 3,
          columns: [
            [{ kind: 'browser', sessionId: null, payload: null }],
            [{ kind: 'browser', sessionId: null, payload: null }],
          ],
        },
      }),
    ],
    [
      'three columns',
      raw({
        value: {
          version: 3,
          columns: [[], [], []],
        },
      }),
    ],
  ])('reads no grid from %s', (_name, text) => {
    expect(parseStoredDockGrid({ raw: text })).toBeNull();
  });

  it('keeps the panels and drops a width, a use or a focus it cannot read', () => {
    const parsed = parseStoredDockGrid({
      raw: raw({
        value: {
          version: 3,
          columns: [[{ kind: 'browser', sessionId: null, payload: null }]],
          used: ['conversation', 'browser', 'browser'],
          focus: { at: 'tool', kind: 'terminal' },
          widths: { browser: 'wide', terminal: 400, conversation: 300 },
        },
      }),
    });

    expect(parsed).toEqual({
      columns: [[{ kind: 'browser', sessionId: null, payload: null }]],
      used: ['browser'],
      focus: { at: 'page' },
      widths: { terminal: 400 },
      splits: {},
    });
  });

  it('writes the row heights under version 3, beside the fields an older build reads', () => {
    const stored: unknown = JSON.parse(storedDockGridOf({ grid: GRID }));
    const plain: unknown = JSON.parse(storedDockGridOf({ grid: { ...GRID, splits: {} } }));

    expect(stored).toMatchObject({ version: 3, splits: { 'browser/terminal': 0.64 } });
    expect(plain).not.toHaveProperty('splits');
    expect({ ...Object(stored), splits: undefined }).toEqual({
      ...Object(plain),
      splits: undefined,
    });
  });

  it('drops a row height it cannot read and keeps the rest', () => {
    const parsed = parseStoredDockGrid({
      raw: raw({
        value: {
          version: 3,
          columns: [[{ kind: 'browser', sessionId: null, payload: null }]],
          splits: {
            'browser/terminal': 0.3,
            'browser/conversation': 0.4,
            'terminal/monitoring': 1.2,
            monitoring: 0.5,
          },
        },
      }),
    });

    expect(parsed?.splits).toEqual({ 'browser/terminal': 0.3 });
  });

  it('reads a saved grid of the old version 2 shape as no grid', () => {
    const parsed = parseStoredDockGrid({
      raw: raw({
        value: {
          version: 2,
          columns: [
            [{ kind: 'browser', sessionId: null, payload: null }],
            [{ kind: 'monitoring', sessionId: null, payload: null }],
          ],
          used: ['monitoring', 'browser'],
          focus: { at: 'page' },
          widths: { browser: 700 },
        },
      }),
    });

    expect(parsed).toBeNull();
  });

  it('writes and reads the bottom region with its height', () => {
    const grid: DrawerGrid = {
      ...GRID,
      bottom: { keys: ['monitoring'], height: 320 },
    };
    const stored: unknown = JSON.parse(storedDockGridOf({ grid }));

    expect(stored).toMatchObject({ version: 3, bottom: { keys: ['monitoring'], height: 320 } });
    expect(parseStoredDockGrid({ raw: JSON.stringify(stored) })).toEqual(grid);
  });

  it.each([
    ['a key that is not open', { keys: ['unknown'] }],
    ['a repeated key', { keys: ['monitoring', 'monitoring'] }],
    ['more cells than the region holds', { keys: ['monitoring', 'browser', 'terminal'] }],
  ])('refuses a bottom with %s', (_name, bottom) => {
    const stored = { ...JSON.parse(storedDockGridOf({ grid: GRID })), bottom };

    expect(parseStoredDockGrid({ raw: JSON.stringify(stored) })).toBeNull();
  });

  it('drops a bottom height it cannot read and keeps the keys', () => {
    const stored = {
      ...JSON.parse(storedDockGridOf({ grid: GRID })),
      bottom: { keys: ['monitoring'], height: 20 },
    };

    expect(parseStoredDockGrid({ raw: JSON.stringify(stored) })?.bottom).toEqual({
      keys: ['monitoring'],
    });
  });

  it('writes the panels of a split Terminal and reads them back with a width per key', () => {
    const grid: DrawerGrid = {
      ...GRID,
      widths: { ...GRID.widths, terminal: 520, 'terminal:2': 480 },
      terminals: {
        terminal: { shells: [brandId<TerminalTabId>({ value: 'tab-harborline-dev' })], side: null },
        'terminal:2': {
          shells: [brandId<TerminalTabId>({ value: 'tab-harborline-test' })],
          side: 'right',
        },
      },
    };

    expect(parseStoredDockGrid({ raw: storedDockGridOf({ grid }) })).toEqual(grid);
  });

  it('reads back the place of an extra panel and drops a place it cannot read', () => {
    const placed: DrawerGrid = {
      ...GRID,
      terminals: {
        terminal: { shells: [], side: null },
        'terminal:2': {
          shells: [brandId<TerminalTabId>({ value: 'tab-harborline-test' })],
          side: 'right',
          at: { column: 0, row: 1, isAlone: false },
        },
      },
    };
    const raw = JSON.parse(storedDockGridOf({ grid: placed }));
    const broken = {
      ...raw,
      terminals: {
        ...raw.terminals,
        'terminal:2': { ...raw.terminals['terminal:2'], at: { column: -1, row: 0, isAlone: true } },
      },
    };

    expect(parseStoredDockGrid({ raw: JSON.stringify(raw) })).toEqual(placed);
    expect(
      parseStoredDockGrid({ raw: JSON.stringify(broken) })?.terminals?.['terminal:2']?.at,
    ).toBeUndefined();
  });

  it('writes the extra panels beside the columns, so an older build keeps the first Terminal', () => {
    const stored: unknown = JSON.parse(
      storedDockGridOf({
        grid: {
          ...GRID,
          widths: { ...GRID.widths, 'terminal:2': 480 },
          terminals: {
            terminal: { shells: [], side: null },
            'terminal:2': {
              shells: [brandId<TerminalTabId>({ value: 'tab-harborline-test' })],
              side: 'down',
            },
          },
        },
      }),
    );
    const record = Object(stored);
    const kinds: ReadonlyArray<string> = record.columns
      .flat()
      .map((panel: { kind: string }) => panel.kind);

    expect(record.version).toBe(3);
    expect(kinds).toEqual(['browser', 'terminal', 'monitoring']);
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(Object.keys(record.widths)).toContain('terminal:2');
  });

  it('reads a row an older build saved as one Terminal panel', () => {
    const parsed = parseStoredDockGrid({ raw: storedDockGridOf({ grid: GRID }) });

    expect(parsed?.terminals).toBeUndefined();
  });

  it('drops a panel it cannot read and a shell two panels claim', () => {
    const base: unknown = JSON.parse(storedDockGridOf({ grid: GRID }));
    const parsed = parseStoredDockGrid({
      raw: raw({
        value: {
          ...Object(base),
          terminals: {
            terminal: { shells: ['tab-a', 'tab-b'], side: null },
            'terminal:2': { shells: ['tab-b', 'tab-c'], side: 'right' },
            'terminal:3': { shells: ['tab-d'], side: 'sideways' },
          },
        },
      }),
    });

    expect(Object.keys(parsed?.terminals ?? {})).toEqual(['terminal', 'terminal:2']);
    expect(parsed?.terminals?.['terminal:2']?.shells).toEqual(['tab-c']);
  });

  it('drops the panels when the row has no first Terminal', () => {
    const base: unknown = JSON.parse(
      storedDockGridOf({
        grid: { ...GRID, columns: [[{ kind: 'monitoring', sessionId: null, payload: null }]] },
      }),
    );
    const parsed = parseStoredDockGrid({
      raw: raw({
        value: {
          ...Object(base),
          terminals: { 'terminal:2': { shells: ['tab-a'], side: 'right' } },
        },
      }),
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.terminals).toBeUndefined();
  });

  it('keeps an extra Terminal panel on the stage across a reload', () => {
    const grid: DrawerGrid = {
      ...GRID,
      terminals: {
        terminal: { shells: [brandId<TerminalTabId>({ value: 'tab-harborline-dev' })], side: null },
        'terminal:2': {
          shells: [brandId<TerminalTabId>({ value: 'tab-harborline-logs' })],
          side: 'right',
        },
      },
      stage: { keys: ['terminal:2'] },
    };

    const parsed = parseStoredDockGrid({ raw: storedDockGridOf({ grid }) });

    expect(parsed?.stage?.keys).toEqual(['terminal:2']);
    expect(parsed?.terminals).toEqual(grid.terminals);
  });

  it('drops a staged extra panel the terminals no longer hold', () => {
    const grid: DrawerGrid = { ...GRID, stage: { keys: ['terminal:3'] } };

    expect(parseStoredDockGrid({ raw: storedDockGridOf({ grid }) })?.stage).toBeUndefined();
  });
});
