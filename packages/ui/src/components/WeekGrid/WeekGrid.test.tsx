// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { WeekGrid } from '.';
import type { WeekGridDay } from './types';

const DAYS: ReadonlyArray<WeekGridDay> = [
  {
    key: 'mon',
    label: 'Mon 30 Nov',
    weekday: 'Mon',
    date: '30',
    isToday: false,
    isWeekend: false,
    blocks: [
      {
        key: 'planning',
        title: 'Harborline planning',
        startMinute: 540,
        endMinute: 630,
        timeLabel: '09:00',
        color: 'var(--color-identity-2)',
        ariaLabel: '09:00 Harborline planning',
      },
    ],
  },
  {
    key: 'tue',
    label: 'Tue 1 Dec',
    weekday: 'Tue',
    date: '1',
    isToday: true,
    isWeekend: false,
    allDay: [
      {
        key: 'offsite',
        title: 'Northwind offsite',
        color: 'var(--color-identity-3)',
        ariaLabel: 'All day Northwind offsite',
      },
    ],
    blocks: [
      {
        key: 'busy',
        title: 'Busy',
        startMinute: 960,
        endMinute: 1020,
        timeLabel: '16:00',
        color: 'var(--color-identity-5)',
        isQuiet: true,
        ariaLabel: '16:00 Busy',
      },
      {
        key: 'sync-a',
        title: 'Acme sync A',
        startMinute: 600,
        endMinute: 660,
        timeLabel: '10:00',
        color: 'var(--color-identity-1)',
        ariaLabel: '10:00 Acme sync A',
      },
      {
        key: 'sync-b',
        title: 'Acme sync B',
        startMinute: 600,
        endMinute: 660,
        timeLabel: '10:00',
        color: 'var(--color-identity-1)',
        ariaLabel: '10:00 Acme sync B',
      },
      {
        key: 'sync-c',
        title: 'Acme sync C',
        startMinute: 602,
        endMinute: 660,
        timeLabel: '10:00',
        color: 'var(--color-identity-1)',
        ariaLabel: '10:00 Acme sync C',
      },
    ],
  },
];

const PROPS = {
  days: DAYS,
  fromMinute: 420,
  toMinute: 1260,
  width: 500,
  weekendShare: 0.5,
  lanesMax: 2,
  ariaLabel: 'Week',
  scrollToMinute: 480,
  scrollKey: 'w1',
} as const;

describe('WeekGrid', () => {
  afterEach(cleanup);

  it('names the week and each day, with the date number and the today mark', () => {
    render(<WeekGrid {...PROPS} />);

    const week = screen.getByRole('group', { name: 'Week' });
    const monday = within(week).getByRole('region', { name: 'Mon 30 Nov' });
    expect(within(monday).getByText('Harborline planning')).toBeTruthy();
    expect(within(week).getByRole('region', { name: 'Tue 1 Dec' }).hasAttribute('data-today')).toBe(
      true,
    );
    expect(within(week).getByRole('heading', { name: 'Tue 1 Dec' }).textContent).toBe('Tue1');
  });

  it('draws an hour axis from the first to the last hour', () => {
    render(<WeekGrid {...PROPS} />);

    expect(screen.getByText('07:00')).toBeTruthy();
    expect(screen.getByText('20:00')).toBeTruthy();
    expect(screen.queryByText('21:00')).toBeNull();
  });

  it('draws the all-day strip only for a day that has one', () => {
    render(<WeekGrid {...PROPS} />);

    const strip = screen.getByRole('list', { name: 'Tue 1 Dec all day' });
    expect(within(strip).getByText('Northwind offsite')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Mon 30 Nov all day' }).children).toHaveLength(0);
  });

  it('draws a now line across every column, solid on today', () => {
    const { container } = render(<WeekGrid {...PROPS} nowMinute={680} nowLabel="11:20" />);

    expect(container.querySelectorAll('[data-week-now="today"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-week-now="other"]')).toHaveLength(1);
    expect(screen.getByText('11:20')).toBeTruthy();
  });

  it('draws no now line when today is not on screen', () => {
    const { container } = render(<WeekGrid {...PROPS} />);

    expect(container.querySelector('[data-week-now]')).toBeNull();
  });

  it('marks today by its header and now line only, with no tint on the column', () => {
    render(<WeekGrid {...PROPS} nowMinute={680} nowLabel="11:20" />);

    const today = screen.getByRole('region', { name: 'Tue 1 Dec' });
    const other = screen.getByRole('region', { name: 'Mon 30 Nov' });
    expect(today.className).toBe(other.className);
    expect(today.className).not.toContain('bg-primary');
    expect(screen.getByRole('heading', { name: 'Tue 1 Dec' }).innerHTML).toContain(
      'bg-primary-solid',
    );
  });

  it('puts overlapping blocks side by side with no block under another', () => {
    const { container } = render(<WeekGrid {...PROPS} width={760} />);

    const left = (key: string): number =>
      Number.parseFloat(
        container.querySelector<HTMLElement>(`[data-week-block="${key}"]`)?.style.left ?? 'NaN',
      );
    const width = (key: string): number =>
      Number.parseFloat(
        container.querySelector<HTMLElement>(`[data-week-block="${key}"]`)?.style.width ?? 'NaN',
      );
    expect(left('sync-a') + width('sync-a')).toBeLessThan(left('sync-b'));
    expect(width('sync-a')).toBeCloseTo(width('sync-b'), 5);
    for (const key of ['sync-a', 'sync-b']) {
      const block = container.querySelector<HTMLElement>(`[data-week-block="${key}"]`);
      expect(block?.style.zIndex).toBe('');
    }
  });

  it('puts the title before the time and lets the time drop first in a narrow block', () => {
    const quick: WeekGridDay = {
      key: 'wed',
      label: 'Wed 2 Dec',
      weekday: 'Wed',
      date: '2',
      isToday: false,
      isWeekend: false,
      blocks: [
        {
          key: 'quick',
          title: 'Payments api standup',
          startMinute: 840,
          endMinute: 855,
          timeLabel: '14:00',
          color: 'var(--color-identity-2)',
          ariaLabel: '14:00 Payments api standup',
        },
      ],
    };
    const { container } = render(<WeekGrid {...PROPS} days={[quick]} />);

    const spans = [
      ...(container.querySelector('[data-week-block="quick"]')?.querySelectorAll('span') ?? []),
    ];
    const text = container.querySelector('[data-week-block="quick"]')?.textContent ?? '';
    expect(text.indexOf('Payments api standup')).toBeLessThan(text.indexOf('14:00'));
    expect(spans.find((span) => span.textContent === '14:00')?.className).toContain(
      '@max-[104px]:hidden',
    );
    const title = spans.find((span) => span.textContent === 'Payments api standup');
    expect(title?.className).toContain('truncate');
    expect(title?.className).not.toContain('hidden');
  });

  it('folds the blocks past two lanes into a chip that reports them', () => {
    const onMore = vi.fn();
    render(<WeekGrid {...PROPS} width={560} onMore={onMore} />);

    const chip = screen.getByRole('button', { name: '1 more at this time' });
    expect(chip.textContent).toBe('+1');
    fireEvent.click(chip);

    expect(onMore).toHaveBeenCalledWith(
      expect.objectContaining({ dayKey: 'tue', keys: ['sync-c'] }),
    );
    expect(screen.queryByRole('button', { name: '10:00 Acme sync C' })).toBeNull();
  });

  it('opens a block from the keyboard and marks the selected one', () => {
    const onSelect = vi.fn();
    render(<WeekGrid {...PROPS} selectedKey="busy" onSelect={onSelect} />);

    const block = screen.getByRole('button', { name: '09:00 Harborline planning' });
    block.focus();
    expect(document.activeElement).toBe(block);
    fireEvent.click(block);

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ key: 'planning' }));
    expect(screen.getByRole('button', { name: '16:00 Busy' }).getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it('draws plain blocks with no button when nothing can be selected', () => {
    render(<WeekGrid {...PROPS} />);

    expect(screen.queryByRole('button', { name: '09:00 Harborline planning' })).toBeNull();
    expect(screen.getByRole('img', { name: '09:00 Harborline planning' })).toBeTruthy();
  });

  it('draws the marks a caller gives for a block, on a one line and a two line block', () => {
    const { container } = render(
      <WeekGrid
        {...PROPS}
        renderMarks={({ blockKey }) =>
          blockKey === 'planning' || blockKey === 'busy' ? (
            <span data-test-mark={blockKey}>mark</span>
          ) : null
        }
      />,
    );

    const planning = container.querySelector('[data-week-block="planning"]');
    const busy = container.querySelector('[data-week-block="busy"]');
    const other = container.querySelector('[data-week-block="sync-a"]');
    expect(
      planning?.querySelector('[data-week-block-marks] [data-test-mark="planning"]'),
    ).not.toBeNull();
    expect(busy?.querySelector('[data-week-block-marks] [data-test-mark="busy"]')).not.toBeNull();
    expect(other?.querySelector('[data-week-block-marks]')).toBeNull();
  });

  it('lets a block drop its marks when it is under 60 pixels wide', () => {
    const { container } = render(
      <WeekGrid {...PROPS} renderMarks={({ blockKey }) => <span>{blockKey}</span>} />,
    );

    const marks = container.querySelector('[data-week-block="planning"] [data-week-block-marks]');
    expect(marks?.className).toContain('@max-[60px]:hidden');
    expect(container.querySelector('[data-week-block="planning"]')?.className).toContain(
      '@container',
    );
  });

  it('scrolls the viewport to the minute it is given, again when the key changes', () => {
    const { container, rerender } = render(<WeekGrid {...PROPS} scrollToMinute={540} />);
    const viewport = container.querySelector<HTMLElement>('.overflow-y-auto');

    expect(viewport?.scrollTop).toBe(104);

    rerender(<WeekGrid {...PROPS} scrollToMinute={660} scrollKey="w2" />);

    expect(viewport?.scrollTop).toBe(208);
  });
});
