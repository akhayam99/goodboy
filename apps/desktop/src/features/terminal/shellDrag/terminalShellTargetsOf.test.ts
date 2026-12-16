import { brandId } from '@goodboy/types';
import type { PaneRect } from '@goodboy/ui';
import { describe, expect, it } from 'vitest';
import type { TerminalTabId } from '../../../shared/types/terminal';
import type { TerminalPanelKey } from '../../../store/slices/drawer/state';
import { terminalShellMarksOf } from './terminalShellMarksOf';
import { terminalShellTargetAt } from './terminalShellTargetAt';
import { terminalShellTargetsOf, type TerminalShellStrip } from './terminalShellTargetsOf';

const DEV = brandId<TerminalTabId>({ value: 'tab-harborline-dev' });
const TEST = brandId<TerminalTabId>({ value: 'tab-harborline-test' });
const LOGS = brandId<TerminalTabId>({ value: 'tab-harborline-logs' });
const BUILD = brandId<TerminalTabId>({ value: 'tab-harborline-build' });

const CELL: PaneRect = { x: 0, y: 0, width: 400, height: 300 };

type StripParams = {
  readonly panelKey: TerminalPanelKey;
  readonly shells: ReadonlyArray<TerminalTabId>;
  readonly top?: number;
};

const stripOf = ({ panelKey, shells, top = 0 }: StripParams): TerminalShellStrip => ({
  panelKey,
  name: panelKey === 'terminal' ? 'dev' : 'logs',
  head: { x: 0, y: top, width: 400, height: 40 },
  tabs: shells.map((id, index) => ({
    id,
    rect: { x: 10 + index * 80, y: top + 8, width: 76, height: 24 },
  })),
});

const idsOf = (shellId: TerminalTabId, strips: ReadonlyArray<TerminalShellStrip>) =>
  terminalShellTargetsOf({ shellId, strips, cells: { terminal: CELL } }).map((target) => target.id);

describe('where a torn shell lands', () => {
  it('draws the landing the dock solves for the new panel, on the panel the shell leaves', () => {
    const solved: PaneRect = { x: 260, y: 0, width: 240, height: 300 };
    const asked: Array<string> = [];
    const targets = terminalShellTargetsOf({
      shellId: LOGS,
      strips: [stripOf({ panelKey: 'terminal:2', shells: [TEST, LOGS] })],
      cells: { terminal: CELL, 'terminal:2': { x: 0, y: 320, width: 400, height: 300 } },
      landingOf: ({ from, side }) => {
        asked.push(`${from} ${side}`);
        return { isFitting: true, rect: side === 'right' ? solved : null };
      },
    });
    const right = targets.find((target) => target.id === 'edge:right');
    const down = targets.find((target) => target.id === 'edge:down');

    expect(asked).toEqual(['terminal:2 right', 'terminal:2 down']);
    expect(right?.kind === 'edge' ? right.landing : null).toEqual(solved);
    expect(down?.kind === 'edge' ? down.bar.y : null).toBe(320 + 300 - 6);
  });

  it('offers no edge whose new panel would not fit', () => {
    const ids = terminalShellTargetsOf({
      shellId: TEST,
      strips: [stripOf({ panelKey: 'terminal', shells: [DEV, TEST] })],
      cells: { terminal: CELL },
      landingOf: ({ side }) => ({ isFitting: side === 'down', rect: null }),
    }).map((target) => target.id);

    expect(ids).toContain('edge:down');
    expect(ids).not.toContain('edge:right');
  });
});

describe('where a shell can be dropped', () => {
  it('offers every slot of the strip except the one it already holds', () => {
    const ids = idsOf(TEST, [stripOf({ panelKey: 'terminal', shells: [DEV, TEST, LOGS] })]);

    expect(ids).toEqual(['terminal:0', 'terminal:2', 'edge:right', 'edge:down']);
  });

  it('puts a line before the first tab and after the last', () => {
    const targets = terminalShellTargetsOf({
      shellId: LOGS,
      strips: [stripOf({ panelKey: 'terminal', shells: [DEV, TEST, LOGS] })],
      cells: { terminal: CELL },
    });
    const first = targets[0];

    expect(first?.kind === 'strip' ? first.line.x : null).toBe(8);
    expect(first?.kind === 'strip' ? first.wash.width : null).toBe(400);
  });

  it('offers a slot in another strip with the words that name its result', () => {
    const targets = terminalShellTargetsOf({
      shellId: TEST,
      strips: [
        stripOf({ panelKey: 'terminal', shells: [DEV, TEST] }),
        stripOf({ panelKey: 'terminal:2', shells: [LOGS], top: 120 }),
      ],
      cells: { terminal: CELL },
    });
    const joins = targets.flatMap((target) =>
      target.kind === 'strip' && target.panelKey === 'terminal:2' ? [target.words] : [],
    );

    expect(joins).toEqual(['Join Terminal, logs, position 1', 'Join Terminal, logs, position 2']);
  });

  it('never offers to tear the only shell of a panel or to leave the first panel empty', () => {
    const targets = terminalShellTargetsOf({
      shellId: DEV,
      strips: [
        stripOf({ panelKey: 'terminal', shells: [DEV] }),
        stripOf({ panelKey: 'terminal:2', shells: [LOGS, TEST], top: 120 }),
      ],
      cells: { terminal: CELL },
    });

    expect(targets).toEqual([]);
  });

  it('lets the only shell of an extra panel join another strip', () => {
    const ids = idsOf(LOGS, [
      stripOf({ panelKey: 'terminal', shells: [DEV, TEST] }),
      stripOf({ panelKey: 'terminal:2', shells: [LOGS], top: 120 }),
    ]);

    expect(ids).toEqual(['terminal:0', 'terminal:1', 'terminal:2']);
  });

  it('offers no new panel at the cap of three', () => {
    const ids = idsOf(DEV, [
      stripOf({ panelKey: 'terminal', shells: [DEV, BUILD] }),
      stripOf({ panelKey: 'terminal:2', shells: [TEST], top: 120 }),
      stripOf({ panelKey: 'terminal:3', shells: [LOGS], top: 240 }),
    ]);

    expect(ids.filter((id) => id.startsWith('edge'))).toEqual([]);
  });

  it('finds the nearest slot under the pointer and an edge only once torn', () => {
    const targets = terminalShellTargetsOf({
      shellId: TEST,
      strips: [stripOf({ panelKey: 'terminal', shells: [DEV, TEST, LOGS] })],
      cells: { terminal: CELL },
    });

    expect(terminalShellTargetAt({ targets, x: 12, y: 20, isTorn: false })?.id).toBe('terminal:0');
    expect(terminalShellTargetAt({ targets, x: 390, y: 150, isTorn: false })).toBeNull();
    expect(terminalShellTargetAt({ targets, x: 390, y: 150, isTorn: true })?.id).toBe('edge:right');
    expect(terminalShellTargetAt({ targets, x: 100, y: 290, isTorn: true })?.id).toBe('edge:down');
  });

  it('draws quiet bars while torn, an insert line over a strip and a landing on an edge', () => {
    const targets = terminalShellTargetsOf({
      shellId: TEST,
      strips: [stripOf({ panelKey: 'terminal', shells: [DEV, TEST, LOGS] })],
      cells: { terminal: CELL },
    });
    const strip = targets.find((target) => target.kind === 'strip') ?? null;
    const edge = targets.find((target) => target.id === 'edge:right') ?? null;

    const quiet = terminalShellMarksOf({ targets, hover: null, isTorn: true, isPreview: false });
    const insert = terminalShellMarksOf({ targets, hover: strip, isTorn: true, isPreview: false });
    const landing = terminalShellMarksOf({ targets, hover: edge, isTorn: true, isPreview: true });

    expect(quiet.marks.map((mark) => mark.kind)).toEqual(['edge', 'edge']);
    expect(insert.marks.map((mark) => mark.kind)).toEqual(['edge', 'edge', 'insert']);
    expect(landing.marks.map((mark) => mark.kind)).toEqual(['landing']);
    expect(landing.armedId).toBe('edge:right');
  });
});
