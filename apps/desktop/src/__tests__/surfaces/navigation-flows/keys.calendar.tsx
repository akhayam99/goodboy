import { expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { shortcutGlyphs, type ShortcutId } from '../../../shared/keyboard/registry';
import { dayStartOf } from '../../../features/calendar/dayStartOf';
import { pressShortcut } from '../../helpers/pressKey';
import { type Row, WAIT, settle, useAppStore } from './harness';

const WEEK_DAYS = 7;

type PressParams = {
  readonly id: ShortcutId;
};

const openCalendar = async (): Promise<void> => {
  useAppStore.getState().openStudio({ studio: { kind: 'calendar' } });
  await screen.findByRole('heading', { name: 'Calendar' }, WAIT);
};

const press = async ({ id }: PressParams): Promise<void> => {
  const anchor = await screen.findByRole('button', { name: /^Search or run \(/ });
  anchor.focus();
  pressShortcut({ id, target: anchor });
  await settle();
};

type ShownParams = {
  readonly dayOffset: number;
};

const shownIs = async ({ dayOffset }: ShownParams): Promise<void> =>
  waitFor(
    () =>
      expect(useAppStore.getState().calendarShownDay).toBe(
        dayStartOf({ at: Date.now(), dayOffset }),
      ),
    WAIT,
  );

type RowParams = {
  readonly id: ShortcutId;
  readonly open: () => Promise<void>;
  readonly lands: () => Promise<void>;
};

const calendarRow = ({ id, open, lands }: RowParams): Row => ({
  name: `key ${id} (${shortcutGlyphs(id)}) on the Calendar page`,
  covers: [`key:${id}`],
  open,
  lands,
});

type StepParams = {
  readonly id: ShortcutId;
  readonly dayOffset: number;
};

const stepRow = ({ id, dayOffset }: StepParams): Row =>
  calendarRow({
    id,
    open: async () => {
      useAppStore.getState().showCalendarDay({ day: null });
      await openCalendar();
      await press({ id });
    },
    lands: () => shownIs({ dayOffset }),
  });

type SpanParams = {
  readonly id: ShortcutId;
  readonly span: 'day' | 'week';
};

const savedSpans = (): ReadonlyArray<string | undefined> =>
  Object.values(useAppStore.getState().workspaceValues).map((held) => held['calendar.span']);

const spanRow = ({ id, span }: SpanParams): Row =>
  calendarRow({
    id,
    open: async () => {
      await openCalendar();
      await press({ id });
    },
    lands: () => waitFor(() => expect(savedSpans()).toContain(span), WAIT),
  });

export const CALENDAR_KEY_ROWS: ReadonlyArray<Row> = [
  stepRow({ id: 'calendar.next', dayOffset: WEEK_DAYS }),
  stepRow({ id: 'calendar.nextKey', dayOffset: WEEK_DAYS }),
  stepRow({ id: 'calendar.previous', dayOffset: -WEEK_DAYS }),
  stepRow({ id: 'calendar.previousKey', dayOffset: -WEEK_DAYS }),
  calendarRow({
    id: 'calendar.today',
    open: async () => {
      useAppStore
        .getState()
        .showCalendarDay({ day: dayStartOf({ at: Date.now(), dayOffset: 21 }) });
      await openCalendar();
      await press({ id: 'calendar.today' });
    },
    lands: () => waitFor(() => expect(useAppStore.getState().calendarShownDay).toBeNull(), WAIT),
  }),
  spanRow({ id: 'calendar.day', span: 'day' }),
  spanRow({ id: 'calendar.week', span: 'week' }),
];
