// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { reminderBannerKeyOf } from './reminderBannerKeyOf';
import { reminderBannersOf } from './reminderBannersOf';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const LAUNCHED_AT = 1_000;
const NOW = 10_000;

type EntryParams = {
  readonly id: string;
  readonly dueAt: number;
  readonly snoozedUntil?: number | null;
};

const entry = ({ id, dueAt, snoozedUntil = null }: EntryParams): ReminderEntry => ({
  id: brandId<ReminderId>({ value: id }),
  workspaceId: NORTHWIND,
  kind: 'reminder',
  text: `Ping ${id}`,
  body: '',
  trigger: 'time',
  dueAt,
  offsetMs: null,
  target: null,
  meetingId: null,
  repoPath: null,
  snoozedUntil,
  doneAt: null,
  createdAt: 1,
});

type BannerParams = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly seen?: ReadonlySet<string>;
  readonly isHeld?: boolean;
};

const bannersOf = ({ entries, seen = new Set<string>(), isHeld = false }: BannerParams) =>
  reminderBannersOf({ entries, now: NOW, launchedAt: LAUNCHED_AT, seenKeys: seen, isHeld });

describe('reminderBannersOf', () => {
  it('shows one banner for a reminder that came due while Goodboy ran', () => {
    const banners = bannersOf({ entries: [entry({ id: 'a', dueAt: 5_000 })] });

    expect(banners.map((banner) => banner.body)).toEqual(['Ping a']);
  });

  it('shows no banner for a reminder that was already due at launch, it waits in Needs you', () => {
    expect(bannersOf({ entries: [entry({ id: 'a', dueAt: 500 })] })).toEqual([]);
  });

  it('shows a reminder once per due time, and again after a snooze ends', () => {
    const first = entry({ id: 'a', dueAt: 5_000 });
    const seen = new Set([reminderBannerKeyOf({ entry: first })]);
    const snoozed = entry({ id: 'a', dueAt: 5_000, snoozedUntil: 8_000 });

    expect(bannersOf({ entries: [first], seen })).toEqual([]);
    expect(bannersOf({ entries: [snoozed], seen })).toHaveLength(1);
  });

  it('holds every banner while a call runs and shows them once it ends', () => {
    const entries = [entry({ id: 'a', dueAt: 5_000 })];

    expect(bannersOf({ entries, isHeld: true })).toEqual([]);
    expect(bannersOf({ entries, isHeld: false })).toHaveLength(1);
  });

  it('folds the reminders that waited through a call into one banner', () => {
    const banners = bannersOf({
      entries: [entry({ id: 'a', dueAt: 5_000 }), entry({ id: 'b', dueAt: 6_000 })],
    });

    expect(banners).toHaveLength(1);
    expect(banners[0]?.title).toBe('2 reminders are due');
    expect(banners[0]?.keys).toHaveLength(2);
  });
});
