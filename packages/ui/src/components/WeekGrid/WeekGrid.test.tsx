// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { WeekGrid } from '.';
import { laneBoxOf } from './blockLayoutOf';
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
        isBand: true,
        ariaLabel: '16:00 Busy',
      },
      {
        key: 'focus',
        title: 'Focus time',
        startMinute: 600,
        endMinute: 720,
        timeLabel: '10:00',
        color: 'var(--color-identity-5)',
        isBand: true,
        ariaLabel: '10:00 Focus time',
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

  it('draws a solid now line in the column of today only', () => {
    const { container } = render(<WeekGrid {...PROPS} nowMinute={680} nowLabel="11:20" />);

    const lines = container.querySelectorAll<HTMLElement>('[data-week-now]');
    expect(lines).toHaveLength(1);
    expect(lines[0]?.getAttribute('data-week-now')).toBe('today');
    expect(lines[0]?.closest('section')?.hasAttribute('data-today')).toBe(true);
    expect(lines[0]?.className).toContain('h-0.5');
    expect(lines[0]?.className).toContain('bg-primary');
    expect(screen.getByText('11:20')).toBeTruthy();
  });

  it('draws the now line above the blocks, in a readable pill in the gutter', () => {
    const { container } = render(<WeekGrid {...PROPS} nowMinute={680} nowLabel="11:20" />);

    const line = container.querySelector<HTMLElement>('[data-week-now="today"]');
    const blocks = line?.parentElement?.querySelector<HTMLElement>('ul');
    expect(line?.className).toContain('z-10');
    expect(line?.className).toContain('bg-primary');
    expect(blocks?.className).not.toContain('z-');
    const pill = container.querySelector<HTMLElement>('[data-week-now-pill]');
    expect(pill?.textContent).toBe('11:20');
    expect(pill?.className).toContain('bg-primary');
    expect(pill?.className).toContain('text-background');
  });

  it('sizes the grid by its container and only caps it at the width it is given', () => {
    const { container } = render(<WeekGrid {...PROPS} width={640} />);

    const root = container.querySelector<HTMLElement>('[data-week-grid]');
    expect(root?.style.width).toBe('100%');
    expect(root?.style.maxWidth).toBe('640px');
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

    const style = (key: string): CSSStyleDeclaration | undefined =>
      container.querySelector<HTMLElement>(`[data-week-block="${key}"]`)?.style;
    expect(style('sync-a')?.left).toBe(laneBoxOf({ lane: 0, lanes: 2, hasMore: true }).left);
    expect(style('sync-b')?.left).toBe(laneBoxOf({ lane: 1, lanes: 2, hasMore: true }).left);
    expect(style('sync-a')?.width).toBe(style('sync-b')?.width);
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

  it('keeps every chip to one truncated title line, tall blocks included', () => {
    const hour: WeekGridDay = {
      key: 'wed',
      label: 'Wed 2 Dec',
      weekday: 'Wed',
      date: '2',
      isToday: false,
      isWeekend: false,
      blocks: [
        {
          key: 'hour',
          title: 'Acme onboarding with the payments api team',
          startMinute: 600,
          endMinute: 660,
          timeLabel: '10:00',
          color: 'var(--color-identity-2)',
          ariaLabel: '10:00 Acme onboarding',
        },
        {
          key: 'long',
          title: 'Harborline design review with the whole team',
          startMinute: 720,
          endMinute: 840,
          timeLabel: '12:00',
          color: 'var(--color-identity-3)',
          ariaLabel: '12:00 Harborline design review',
        },
      ],
    };
    const { container } = render(<WeekGrid {...PROPS} days={[hour]} />);

    const spansOf = (key: string): ReadonlyArray<HTMLElement> => [
      ...(container
        .querySelector<HTMLElement>(`[data-week-block="${key}"]`)
        ?.querySelectorAll<HTMLElement>('span') ?? []),
    ];
    const titleOf = (key: string): HTMLElement | undefined =>
      spansOf(key).find(
        (span) => span.textContent?.includes('with the') === true && span.children.length === 0,
      );
    const timeOf = (key: string, label: string): HTMLElement | undefined =>
      spansOf(key).find((span) => span.textContent === label && span.children.length === 0);
    expect(titleOf('hour')?.className).toContain('truncate');
    expect(titleOf('hour')?.className).not.toContain('line-clamp-2');
    expect(titleOf('long')?.className).toContain('truncate');
    expect(titleOf('long')?.className).not.toContain('line-clamp-2');
    expect(timeOf('hour', '10:00')?.className).toContain('@max-[104px]:hidden');
    expect(timeOf('long', '12:00')?.className).toContain('@max-[104px]:hidden');
  });

  it('never gives a busy or focus band a lane and draws it behind the meetings', () => {
    const { container } = render(<WeekGrid {...PROPS} width={760} />);

    const item = (key: string): HTMLElement | null =>
      container.querySelector<HTMLElement>(`[data-week-block="${key}"]`);
    const full = laneBoxOf({ lane: 0, lanes: 1, hasMore: false });
    expect(item('focus')?.style.left).toBe(full.left);
    expect(item('focus')?.style.width).toBe(full.width);
    expect(item('busy')?.style.width).toBe(full.width);
    expect(item('sync-a')?.style.left).toBe(laneBoxOf({ lane: 0, lanes: 2, hasMore: true }).left);
    expect(item('focus')?.hasAttribute('data-week-band')).toBe(true);
    expect(item('focus')?.className).not.toContain('z-1');
    expect(item('sync-a')?.className).toContain('z-1');
    expect(container.querySelectorAll('[data-week-more]')).toHaveLength(0);
  });

  it('names a band by its tooltip only when a meeting covers it', () => {
    const { container } = render(<WeekGrid {...PROPS} width={760} />);

    expect(container.querySelector('[data-week-block="focus"]')?.textContent).toBe('');
    expect(container.querySelector('[data-week-block="busy"]')?.textContent).toContain('Busy');
  });

  it('hides the call link mark until the chip is hovered or focused', () => {
    const linked: WeekGridDay = {
      key: 'wed',
      label: 'Wed 2 Dec',
      weekday: 'Wed',
      date: '2',
      isToday: false,
      isWeekend: false,
      blocks: [
        {
          key: 'call',
          title: 'Harborline sync',
          startMinute: 660,
          endMinute: 720,
          timeLabel: '11:00',
          color: 'var(--color-identity-2)',
          hasCallLink: true,
          ariaLabel: '11:00 Harborline sync',
        },
      ],
    };
    const { container } = render(<WeekGrid {...PROPS} days={[linked]} onSelect={vi.fn()} />);

    const mark = container.querySelector('[data-week-block-call]');
    const anchor = mark;
    expect(anchor?.className).toContain('hidden');
    expect(anchor?.className).toContain('group-hover/chip:flex');
    expect(anchor?.className).toContain('group-focus-within/chip:flex');
    expect(container.querySelector('[data-week-block="call"]')?.className).toContain('group/chip');
  });

  it('draws every all day event of a day in one row, the rest behind a count', () => {
    const busyDay: WeekGridDay = {
      key: 'wed',
      label: 'Wed 2 Dec',
      weekday: 'Wed',
      date: '2',
      isToday: false,
      isWeekend: false,
      allDay: [
        {
          key: 'a',
          title: 'Acme offsite',
          color: 'var(--color-identity-1)',
          ariaLabel: 'All day Acme offsite',
        },
        {
          key: 'b',
          title: 'Cascadia holiday',
          color: 'var(--color-identity-2)',
          ariaLabel: 'All day Cascadia holiday',
        },
        {
          key: 'c',
          title: 'Northwind freeze',
          color: 'var(--color-identity-3)',
          ariaLabel: 'All day Northwind freeze',
        },
      ],
      blocks: [],
    };
    const onMore = vi.fn();
    render(<WeekGrid {...PROPS} days={[busyDay]} onMore={onMore} />);

    const row = screen.getByRole('list', { name: 'Wed 2 Dec all day' });
    expect(within(row).getAllByText(/Acme offsite|Cascadia holiday|Northwind freeze/)).toHaveLength(
      1,
    );
    fireEvent.click(within(row).getByRole('button', { name: '2 more all day' }));
    expect(onMore).toHaveBeenCalledWith(
      expect.objectContaining({ dayKey: 'wed', keys: ['b', 'c'] }),
    );
  });

  it('sits the chip at the top of the overlap, level with the first block', () => {
    const { container } = render(<WeekGrid {...PROPS} width={560} onMore={vi.fn()} />);

    const chip = container.querySelector<HTMLElement>('[data-week-more]');
    const first = container.querySelector<HTMLElement>('[data-week-block="sync-a"]');
    expect(chip?.style.top).toBe(first?.style.top);
  });

  it('hides the hour label that the now label sits on', () => {
    const { container } = render(<WeekGrid {...PROPS} nowMinute={605} nowLabel="10:05" />);

    const gutter = container.querySelector<HTMLElement>(
      '[data-week-grid] .grid > .relative[aria-hidden="true"]',
    );
    if (gutter === null) {
      throw new Error('no gutter');
    }
    expect(within(gutter).getByText('10:05')).toBeTruthy();
    expect(within(gutter).queryByText('10:00')).toBeNull();
    expect(within(gutter).getByText('09:00')).toBeTruthy();
    expect(within(gutter).getByText('11:00')).toBeTruthy();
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

  it('lets a block drop its marks before the time when it is narrow', () => {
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

    expect(viewport?.scrollTop).toBe(96);

    rerender(<WeekGrid {...PROPS} scrollToMinute={660} scrollKey="w2" />);

    expect(viewport?.scrollTop).toBe(200);
  });

  it('draws each card state from the data of its block', () => {
    const stateful: WeekGridDay = {
      key: 'wed',
      label: 'Wed 2 Dec',
      weekday: 'Wed',
      date: '2',
      isToday: true,
      isWeekend: false,
      blocks: [
        {
          key: 'live',
          title: 'Harborline sync',
          startMinute: 660,
          endMinute: 720,
          timeLabel: '11:00',
          rangeLabel: '11:00 to 12:00',
          color: 'var(--color-identity-2)',
          phase: 'live',
          stateLabel: 'Live',
          hasCallLink: true,
          isJoinable: true,
          ariaLabel: '11:00 Harborline sync Live',
        },
        {
          key: 'cancelled',
          title: 'notify-relay planning',
          startMinute: 780,
          endMinute: 840,
          timeLabel: '13:00',
          rangeLabel: '13:00 to 14:00',
          color: 'var(--color-identity-2)',
          reply: 'cancelled',
          stateLabel: 'Cancelled',
          ariaLabel: '13:00 notify-relay planning Cancelled',
        },
        {
          key: 'maybe',
          title: 'Cascadia roadmap',
          startMinute: 900,
          endMinute: 960,
          timeLabel: '15:00',
          rangeLabel: '15:00 to 16:00',
          color: 'var(--color-identity-2)',
          reply: 'maybe',
          stateLabel: 'Maybe',
          ariaLabel: '15:00 Cascadia roadmap Maybe',
        },
        {
          key: 'waiting',
          title: 'Northwind review',
          startMinute: 1020,
          endMinute: 1080,
          timeLabel: '17:00',
          rangeLabel: '17:00 to 18:00',
          color: 'var(--color-identity-2)',
          reply: 'waiting',
          stateLabel: 'Reply',
          ariaLabel: '17:00 Northwind review Reply',
        },
        {
          key: 'past',
          title: 'Acme check in',
          startMinute: 480,
          endMinute: 540,
          timeLabel: '08:00',
          rangeLabel: '08:00 to 09:00',
          color: 'var(--color-identity-2)',
          phase: 'past',
          ariaLabel: '08:00 Acme check in',
        },
      ],
    };
    const onJoin = vi.fn();
    const { container } = render(
      <WeekGrid {...PROPS} days={[stateful]} onSelect={() => undefined} onJoin={onJoin} />,
    );

    const live = container.querySelector('[data-week-block="live"]');
    const row = Array.from(live?.querySelectorAll('button > span') ?? []).map(
      (node) => node.textContent,
    );
    expect(row).toContain('Harborline sync');
    expect(row).toContain('11:00');
    expect(live?.querySelector('[data-week-block-state]')).toBeNull();
    expect(live?.querySelector('[data-week-block-mark="live"]')).not.toBeNull();
    expect(live?.querySelector('[data-week-block-call]')).not.toBeNull();
    expect(live?.querySelector('[data-week-block-marks]')?.className).toContain(
      '@max-[60px]:hidden',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Join Harborline sync' }));
    expect(onJoin).toHaveBeenCalledWith({ key: 'live' });

    const cancelled = container.querySelector('[data-week-block="cancelled"]');
    expect(cancelled?.querySelector('.line-through')?.textContent).toBe('notify-relay planning');
    expect(cancelled?.querySelector('[data-week-block-join]')).toBeNull();
    expect(container.querySelector('[data-week-block="maybe"] button')?.className).toContain(
      'border-dashed',
    );
    expect(container.querySelector('[data-week-block="waiting"] button')?.className).toContain(
      'border-primary-edge',
    );
    expect(container.querySelector('[data-week-block="past"] button')?.className).not.toContain(
      'opacity-',
    );
    expect(container.querySelector('[data-week-block="past"] button')?.className).toContain(
      'text-muted-foreground',
    );
  });
});
