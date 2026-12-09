import { describe, expect, it } from 'vitest';
import { fitColumnsOf, type FitColumn } from './fitColumnsOf';
import { fitNeedOf } from './fitNeedOf';

const COLUMNS: ReadonlyArray<FitColumn> = [
  { key: 'name', track: 'minmax(0,1fr)', minPx: 120, priority: 100, isRequired: true },
  { key: 'menu', track: '32px', minPx: 32, priority: 90, isRequired: true },
  { key: 'cpu', track: '56px', minPx: 56, priority: 80 },
  { key: 'memory', track: '64px', minPx: 64, priority: 70 },
  { key: 'up', track: '56px', minPx: 56, priority: 40 },
  { key: 'command', track: 'minmax(0,1fr)', minPx: 160, priority: 20 },
];

const GAP_PX = 8;
const EDGE_PX = 8;

type WidthParams = {
  readonly width: number | null;
};

const fit = ({ width }: WidthParams) =>
  fitColumnsOf({ columns: COLUMNS, width, gapPx: GAP_PX, edgePx: EDGE_PX });

describe('fitColumnsOf', () => {
  it('shows every column while the width is unknown', () => {
    expect(fit({ width: null })).toEqual(COLUMNS.map((column) => column.key));
  });

  it('drops the lowest priority first and keeps the column order', () => {
    expect(fit({ width: 700 })).toEqual(['name', 'menu', 'cpu', 'memory', 'up', 'command']);
    expect(fit({ width: 500 })).toEqual(['name', 'menu', 'cpu', 'memory', 'up']);
    expect(fit({ width: 340 })).toEqual(['name', 'menu', 'cpu', 'memory']);
    expect(fit({ width: 250 })).toEqual(['name', 'menu', 'cpu']);
  });

  it('keeps required columns in a container that is empty or too small', () => {
    expect(fit({ width: 0 })).toEqual(['name', 'menu']);
    expect(fit({ width: 10 })).toEqual(['name', 'menu']);
  });

  it('never shows a series whose minimum widths with gaps exceed the width', () => {
    for (let width = 200; width <= 800; width += 7) {
      const keys = fit({ width });
      const shown = COLUMNS.filter((column) => keys.includes(column.key));
      const need = fitNeedOf({ columns: shown, gapPx: GAP_PX, edgePx: EDGE_PX });
      const isRequiredOnly = keys.length === 2;
      expect(need <= width || isRequiredOnly).toBe(true);
    }
  });

  it('fits every width the widest series that fits', () => {
    for (let width = 200; width <= 800; width += 7) {
      const keys = fit({ width });
      const dropped = COLUMNS.filter((column) => !keys.includes(column.key));
      const strongest = dropped.reduce((best, column) => Math.max(best, column.priority), 0);
      const shown = COLUMNS.filter((column) => keys.includes(column.key));
      const back = COLUMNS.find((column) => column.priority === strongest);
      if (back === undefined) {
        continue;
      }
      const need = fitNeedOf({
        columns: [...shown, back],
        gapPx: GAP_PX,
        edgePx: EDGE_PX,
      });
      expect(need).toBeGreaterThan(width);
    }
  });
});
