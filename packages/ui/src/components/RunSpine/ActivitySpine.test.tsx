// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ActivitySpine } from './ActivitySpine';
import { SpineDot } from './SpineDot';
import { spineGeometryOf, type SpineMeasuredNode } from './spineGeometryOf';
import type { ActivitySpineItem } from './activityTypes';

afterEach(cleanup);

const ITEMS: ReadonlyArray<ActivitySpineItem> = [
  { kind: 'day', id: 'day-today', label: 'Today, now' },
  {
    kind: 'run',
    id: 'run-1',
    state: 'needsYou',
    stateWord: 'Needs you',
    title: 'Duplicate credit fix',
    meta: '9 agents, 1 refused',
    time: '22:10',
    isUnread: true,
    verbs: <button type="button">Open run</button>,
    events: [
      {
        id: 'e-2',
        time: '22:10',
        tone: 'question',
        content: (
          <span>
            <button type="button">Investigator 4.2</button> asked you something
          </span>
        ),
        action: <button type="button">Answer</button>,
      },
      { id: 'e-1', time: '21:58', tone: 'ok', content: 'Implementer 4 changed 3 files' },
    ],
  },
  {
    kind: 'run',
    id: 'run-2',
    state: 'running',
    stateWord: 'Running',
    title: 'Fix run on #311',
    meta: '2 agents',
    time: '20:31',
    events: [{ id: 'e-3', time: '20:31', tone: 'neutral', content: 'Resolver 1 pushed' }],
  },
  {
    kind: 'fact',
    id: 'f-1',
    time: '20:44',
    content: 'Pull request #311 merged in payments-api',
    verbs: <button type="button">Open decisions</button>,
  },
];

type HarnessProps = {
  readonly initial?: ReadonlyArray<string>;
  readonly onToggle?: (id: string) => void;
};

const Harness = ({ initial = [], onToggle }: HarnessProps) => {
  const [openIds, setOpenIds] = useState<ReadonlyArray<string>>(initial);
  return (
    <ActivitySpine
      label="Activity"
      items={ITEMS}
      openIds={openIds}
      onToggle={({ id }) => {
        onToggle?.(id);
        setOpenIds((ids) =>
          ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
        );
      }}
    />
  );
};

describe('spineGeometryOf with a run lane', () => {
  const nodeOf = ({
    id,
    y,
    lane = 0,
    parentId = null,
    state = 'done',
    isRunLane,
  }: {
    readonly id: string;
    readonly y: number;
    readonly lane?: 0 | 1;
    readonly parentId?: string | null;
    readonly state?: SpineMeasuredNode['state'];
    readonly isRunLane?: boolean;
  }): SpineMeasuredNode => ({
    id,
    y,
    lane,
    parentId,
    state,
    isSettled: false,
    ...(isRunLane === undefined ? {} : { isRunLane }),
  });

  it('forks at the run head and merges where the run began even while it works', () => {
    const paths = spineGeometryOf({
      nodes: [
        nodeOf({ id: 'r', y: 20 }),
        nodeOf({ id: 'e2', y: 60, lane: 1, parentId: 'r', isRunLane: true }),
        nodeOf({ id: 'e1', y: 100, lane: 1, parentId: 'r', isRunLane: true }),
        nodeOf({ id: 'f', y: 140 }),
      ],
    });
    const lane = paths.find((path) => path.kind === 'lane');
    expect(lane?.isMerged).toBe(true);
    expect(lane?.d).toBe('M20 20 C20 40 48 34 48 60 L48 100 C48 112 20 112 20 126');
  });

  it('extends the trunk when the run is the last row', () => {
    const paths = spineGeometryOf({
      nodes: [
        nodeOf({ id: 'r', y: 20 }),
        nodeOf({ id: 'e1', y: 60, lane: 1, parentId: 'r', isRunLane: true }),
      ],
    });
    const tail = paths.find((path) => path.key === 'tail-r');
    expect(tail?.d).toBe('M20 20 L20 86');
    expect(paths.find((path) => path.kind === 'lane')?.d).toContain('20 86');
  });

  it('colours the lane only while the run is running', () => {
    const lanes = ({ state }: { readonly state: SpineMeasuredNode['state'] }) =>
      spineGeometryOf({
        nodes: [
          nodeOf({ id: 'r', y: 20, state }),
          nodeOf({ id: 'e1', y: 60, lane: 1, parentId: 'r', isRunLane: true }),
        ],
      }).find((path) => path.kind === 'lane');
    expect(lanes({ state: 'running' })?.isLive).toBe(true);
    expect(lanes({ state: 'needsYou' })?.isLive).toBe(false);
    expect(lanes({ state: 'done' })?.isLive).toBe(false);
  });

  it('leaves a parent lane unchanged', () => {
    const paths = spineGeometryOf({
      nodes: [
        nodeOf({ id: 'b.1', y: 60, lane: 1, parentId: 'b', state: 'running' }),
        nodeOf({ id: 'b', y: 100, state: 'running' }),
      ],
    });
    const lane = paths.find((path) => path.kind === 'lane');
    expect(lane?.isLive).toBe(false);
    expect(lane?.isMerged).toBe(false);
  });
});

describe('SpineDot', () => {
  it('draws a fact, a tone dot and the question ring', () => {
    const { container } = render(
      <div>
        <SpineDot tone="fact" lane={0} />
        <SpineDot tone="bad" lane={1} />
        <SpineDot tone="question" lane={1} label="Asks you" />
      </div>,
    );
    expect(container.querySelector('[data-spine-dot="fact"]')).not.toBeNull();
    expect(container.querySelector('[data-spine-dot="bad"]')).not.toBeNull();
    expect(screen.getByRole('img', { name: 'Asks you' })).toBeTruthy();
  });
});

describe('ActivitySpine', () => {
  it('draws the day rule, run heads and facts, with events folded', () => {
    const { container } = render(<Harness />);
    expect(container.querySelector('[data-spine-day]')?.textContent).toContain('Today, now');
    expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(2);
    expect(container.querySelectorAll('[data-spine-event]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-spine-fact]')).toHaveLength(1);
  });

  it('makes the head a disclosure button that controls its lane', () => {
    const { container } = render(<Harness />);
    const head = screen.getByRole('button', { name: 'Duplicate credit fix, Needs you, unread' });
    const laneId = head.getAttribute('aria-controls');
    expect(laneId).not.toBeNull();
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector(`#${laneId}`)).not.toBeNull();
    fireEvent.click(head);
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelectorAll('[data-spine-event]')).toHaveLength(2);
  });

  it('keeps verbs and the action outside the head button', () => {
    render(<Harness initial={['run-1']} />);
    const head = screen.getByRole('button', { name: /Duplicate credit fix/ });
    expect(within(head).queryByRole('button')).toBeNull();
    const verb = screen.getByRole('button', { name: 'Open run' });
    expect(head.contains(verb)).toBe(false);
    expect(verb.closest('[data-spine-verbs]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Answer' }).closest('[data-spine-verbs]')).toBeNull();
  });

  it('opens several runs at once', () => {
    const { container } = render(<Harness initial={['run-1', 'run-2']} />);
    expect(container.querySelectorAll('[data-spine-event]')).toHaveLength(3);
  });

  it('moves focus between run heads with the arrow keys, one tab stop', () => {
    render(<Harness />);
    const first = screen.getByRole('button', { name: /Duplicate credit fix/ });
    const second = screen.getByRole('button', { name: /Fix run on #311/ });
    expect(first.tabIndex).toBe(0);
    expect(second.tabIndex).toBe(-1);
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(second, { key: 'Home' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'End' });
    expect(document.activeElement).toBe(second);
  });

  it('closes the run that holds focus on Escape and returns focus to its head', () => {
    render(<Harness initial={['run-1']} />);
    const link = screen.getByRole('button', { name: 'Investigator 4.2' });
    link.focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    const head = screen.getByRole('button', { name: /Duplicate credit fix/ });
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(head);
  });

  it('draws one lane per open run from the measured positions', () => {
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function rect(this: HTMLElement) {
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-spine-node]'));
        const index = nodes.indexOf(this);
        return index < 0 ? new DOMRect(0, 0, 0, 0) : new DOMRect(0, index * 40, 0, 40);
      });
    const { container } = render(<Harness initial={['run-1']} />);
    spy.mockRestore();
    const lanes = container.querySelectorAll('[data-spine-path="lane"]');
    expect(lanes).toHaveLength(1);
    expect(lanes[0]?.getAttribute('data-spine-live')).toBe('false');
    expect(container.querySelectorAll('[data-spine-path="trunk"]').length).toBeGreaterThan(0);
  });

  it('tints the lane of an open run from its lane tone', () => {
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function rect(this: HTMLElement) {
        const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-spine-node]'));
        const index = nodes.indexOf(this);
        return index < 0 ? new DOMRect(0, 0, 0, 0) : new DOMRect(0, index * 40, 0, 40);
      });
    const tinted = ITEMS.map((item) =>
      item.kind === 'run' && item.id === 'run-1' ? { ...item, laneTone: 'lead' as const } : item,
    );
    const { container } = render(
      <ActivitySpine label="Activity" items={tinted} openIds={['run-1']} onToggle={() => {}} />,
    );
    spy.mockRestore();
    const lane = container.querySelector('[data-spine-path="lane"]');
    expect(lane?.getAttribute('data-spine-tone')).toBe('lead');
  });
});
