// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type WorkspaceId } from '@goodboy/types';
import { homeDays } from './homeDays';
import { openedDayOf } from './model/openedDayOf';

type DayParams = {
  readonly day: number;
  readonly hour?: number;
};

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

const at = ({ day, hour = 0 }: DayParams): number => new Date(2026, 9, day, hour).getTime();

const visit = ({ day, hour = 9 }: DayParams, openedDayMs: number | null = null) =>
  homeDays.visit({ workspaceId: HARBORLINE, now: at({ day, hour }), openedDayMs });

beforeEach(() => localStorage.clear());

describe('homeDays', () => {
  it('keeps the day before for every visit of the same day', () => {
    expect(visit({ day: 5 })).toBeNull();
    expect(visit({ day: 12 })).toBe(at({ day: 5 }));
    expect(visit({ day: 12, hour: 18 })).toBe(at({ day: 5 }));
    expect(visit({ day: 13 })).toBe(at({ day: 12 }));
  });

  it('counts a day you worked without opening Home, and holds it for the day', () => {
    visit({ day: 5 });
    expect(visit({ day: 12 }, at({ day: 8 }))).toBe(at({ day: 8 }));
    expect(visit({ day: 12, hour: 11 }, null)).toBe(at({ day: 8 }));
  });

  it('keeps the workspaces apart and survives a value it cannot read', () => {
    visit({ day: 5 });
    expect(
      homeDays.visit({ workspaceId: NORTHWIND, now: at({ day: 12 }), openedDayMs: null }),
    ).toBeNull();
    for (const key of Object.keys(localStorage)) {
      localStorage.setItem(key, '{"day":"soon"}');
    }
    expect(visit({ day: 14 })).toBeNull();
  });
});

describe('openedDayOf', () => {
  it('takes the last day before today a session was opened', () => {
    const openedAt = (params: DayParams): IsoDateTime =>
      brandId<IsoDateTime>({ value: new Date(at(params)).toISOString() });
    expect(
      openedDayOf({
        now: at({ day: 12, hour: 9 }),
        sessions: [
          { lastOpenedAt: openedAt({ day: 5, hour: 10 }) },
          { lastOpenedAt: openedAt({ day: 12, hour: 8 }) },
          { lastOpenedAt: openedAt({ day: 7, hour: 23 }) },
          {},
        ],
      }),
    ).toBe(at({ day: 7 }));
  });
});
