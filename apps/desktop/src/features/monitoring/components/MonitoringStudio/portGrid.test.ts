import { describe, expect, it } from 'vitest';
import type { PortColumns } from './portColumns';
import { PORT_GRIDS } from './portGrid';
import { PORT_COMPACT_FROM_PX, PORT_FULL_FROM_PX, portColumnsOf } from './portColumnsOf';

const REM_PX = 16;
const GAP_PX = 8;
const CHROME_PX = 32;
const NARROW_FLOOR_PX = 440;

const FROM_PX = {
  full: PORT_FULL_FROM_PX,
  compact: PORT_COMPACT_FROM_PX,
  narrow: 0,
} as const satisfies Record<PortColumns, number>;

const LAYOUTS = ['full', 'compact', 'narrow'] as const satisfies ReadonlyArray<PortColumns>;

type TemplateParams = {
  readonly columns: PortColumns;
};

const tracksOf = ({ columns }: TemplateParams): ReadonlyArray<string> => {
  const match = /grid-cols-\[([^\]]+)\]/.exec(PORT_GRIDS[columns]);
  return match === null ? [] : (match[1] ?? '').split(/_(?![^()]*\))/);
};

type TrackParams = {
  readonly track: string;
};

type RemParams = {
  readonly value: string;
};

const remOf = ({ value }: RemParams): number => Number(value.replace('rem', '')) * REM_PX;

const minOf = ({ track }: TrackParams): number => {
  const flexible = /^minmax\(([\d.]+rem),[\d.]+fr\)$/.exec(track);
  if (flexible !== null) {
    return remOf({ value: flexible[1] ?? '0rem' });
  }
  return remOf({ value: track });
};

const isFlexible = ({ track }: TrackParams): boolean => track.includes('fr)');

describe('port grid templates', () => {
  it.each(LAYOUTS)('%s gives every flexible track a minimum width', (columns) => {
    const flexible = tracksOf({ columns }).filter((track) => isFlexible({ track }));

    expect(flexible.length).toBe(2);
    flexible.forEach((track) => {
      expect(minOf({ track })).toBeGreaterThan(0);
    });
  });

  it.each(LAYOUTS)('%s keeps its fixed tracks in rem and never in fr', (columns) => {
    const fixed = tracksOf({ columns }).filter((track) => !isFlexible({ track }));

    fixed.forEach((track) => {
      expect(track).toMatch(/^[\d.]+rem$/);
    });
  });

  it.each(LAYOUTS)('%s fits its minimum widths inside the width it starts at', (columns) => {
    const tracks = tracksOf({ columns });
    const gaps = (tracks.length - 1) * GAP_PX;
    const minimum = tracks.reduce((sum, track) => sum + minOf({ track }), 0) + gaps + CHROME_PX;

    expect(minimum).toBeLessThanOrEqual(columns === 'narrow' ? NARROW_FLOOR_PX : FROM_PX[columns]);
  });

  it('picks the layout from the width the cells really need', () => {
    expect(portColumnsOf({ width: null })).toBe('full');
    expect(portColumnsOf({ width: PORT_FULL_FROM_PX })).toBe('full');
    expect(portColumnsOf({ width: PORT_FULL_FROM_PX - 1 })).toBe('compact');
    expect(portColumnsOf({ width: PORT_COMPACT_FROM_PX })).toBe('compact');
    expect(portColumnsOf({ width: PORT_COMPACT_FROM_PX - 1 })).toBe('narrow');
    expect(portColumnsOf({ width: 507 })).toBe('narrow');
  });
});
