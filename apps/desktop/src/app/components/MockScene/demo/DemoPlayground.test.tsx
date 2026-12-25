// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"enableIframePageLoading":true,"navigation":{"disableChildFrameNavigation":true}}}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { DemoPlayground } from './DemoPlayground';
import { DEMO_CHAPTERS } from './demoChapters';
import { DEMO_GROUPS } from './demoGroups';
import { DEMO_PROTOCOL, type DemoRect, type DemoReportType } from './director/demoProtocol';
import { HINT_PROGRESS_KEY } from './hints/hintProgressKey';
import { DEFAULT_GROUP_ID } from './defaultGroupId';
import { dwellOf } from './hints/dwellOf';
import { RESULT_DWELL_MS } from './hints/resultDwellMs';

const SETUP_ID = DEFAULT_GROUP_ID;

const visibleFrame = (): HTMLIFrameElement => {
  const frame = document.querySelector<HTMLIFrameElement>('iframe[data-shown="true"]');
  if (frame === null) {
    throw new Error('no visible frame');
  }
  return frame;
};

const STAGE_BOX = new DOMRect(0, 0, 1440, 900);

type ReportParams = {
  readonly frame: HTMLIFrameElement;
  readonly type: DemoReportType;
  readonly generation?: number;
  readonly source?: MessageEventSource | null;
};

const report = ({ frame, type, generation = 0, source = frame.contentWindow }: ReportParams) => {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          channel: DEMO_PROTOCOL.channel,
          version: DEMO_PROTOCOL.version,
          generation,
          type,
          elapsedMs: 0,
          durationMs: 0,
          cueIndex: 0,
        },
        origin: window.location.origin,
        source,
      }),
    );
  });
};

type SrcParams = {
  readonly scene: string;
};

const frameOf = ({ scene }: SrcParams): HTMLIFrameElement => {
  const frame = Array.from(document.querySelectorAll('iframe')).find((entry) =>
    (entry.getAttribute('src') ?? '').includes(`scene=${scene}&`),
  );
  if (frame === undefined) {
    throw new Error(`no frame for ${scene}`);
  }
  return frame;
};

type HintParams = {
  readonly frame: HTMLIFrameElement;
  readonly hintId: string | null;
  readonly rect?: DemoRect | null;
  readonly isOffscreen?: boolean;
  readonly isClicked?: boolean;
  readonly isPressed?: boolean;
  readonly generation?: number;
  readonly source?: MessageEventSource | null;
};

const hint = ({
  frame,
  hintId,
  rect = { x: 900, y: 700, width: 28, height: 28 },
  isOffscreen = false,
  isClicked = false,
  isPressed = false,
  generation = 0,
  source = frame.contentWindow,
}: HintParams) => {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          channel: DEMO_PROTOCOL.channel,
          version: DEMO_PROTOCOL.version,
          generation,
          type: 'anchor',
          hintId,
          rect,
          isOffscreen,
          isClicked,
          isPressed,
        },
        origin: window.location.origin,
        source,
      }),
    );
  });
};

type TriedParams = {
  readonly frame: HTMLIFrameElement;
  readonly hintId: string;
};

const tried = ({ frame, hintId }: TriedParams) => {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        data: {
          channel: DEMO_PROTOCOL.channel,
          version: DEMO_PROTOCOL.version,
          generation: 0,
          type: 'tried',
          hintId,
        },
        origin: window.location.origin,
        source: frame.contentWindow,
      }),
    );
  });
};

type ElapseParams = {
  readonly ms: number;
};

const elapse = ({ ms }: ElapseParams) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

type ChapterParams = {
  readonly id: string;
};

const chapterOf = ({ id }: ChapterParams) => {
  const chapter = DEMO_CHAPTERS.find((entry) => entry.id === id);
  if (chapter === undefined) {
    throw new Error(`no chapter ${id}`);
  }
  return chapter;
};

type DoneParams = {
  readonly ids: ReadonlyArray<string>;
};

const idsOf = ({ id }: ChapterParams): ReadonlyArray<string> =>
  chapterOf({ id }).hints.map((entry) => entry.id);

const seedProgress = ({ ids }: DoneParams) => {
  window.sessionStorage.setItem(
    HINT_PROGRESS_KEY,
    JSON.stringify(
      Object.fromEntries([SETUP_ID, ...ids].map((id) => [id, { tried: idsOf({ id }), epoch: 0 }])),
    ),
  );
};

const openSteer = () => {
  seedProgress({ ids: ['bring', 'direction'] });
  window.history.replaceState(null, '', '/?scene=demo#guide');
};

const playgroundRoot = (): HTMLElement => {
  const root = screen.getByRole('heading', { level: 1 }).closest<HTMLElement>('[tabindex="-1"]');
  if (root === null) {
    throw new Error('missing playground root');
  }
  return root;
};

const topBar = (): HTMLElement => {
  const bar = document.querySelector<HTMLElement>('body > div header, header');
  if (bar === null) {
    throw new Error('missing top bar');
  }
  return bar;
};

const railOf = (): HTMLElement => screen.getByRole('navigation', { name: 'Playground groups' });

const groupRows = (): ReadonlyArray<HTMLButtonElement> =>
  Array.from(railOf().querySelectorAll<HTMLButtonElement>('button[data-access]'));

type RowParams = {
  readonly title: string;
};

const rowOf = ({ title }: RowParams): HTMLButtonElement => {
  const row = groupRows().find((entry) => entry.textContent?.includes(title));
  if (row === undefined) {
    throw new Error(`no row ${title}`);
  }
  return row;
};

const stepStates = (): ReadonlyArray<string | null> => {
  const active = groupRows().find((entry) => entry.getAttribute('data-selected') === 'true');
  const tally = /(\d+) of (\d+)/.exec(active?.textContent ?? '');
  if (tally === null) {
    return [];
  }
  const done = Number(tally[1]);
  return Array.from({ length: Number(tally[2]) }, (_, index) => {
    if (index < done) {
      return 'done';
    }
    return index === done ? 'current' : 'todo';
  });
};

const instruction = (): string => screen.getByTestId('demo-dock').textContent ?? '';

beforeEach(() => {
  window.sessionStorage.clear();
  seedProgress({ ids: [] });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(STAGE_BOX);
  window.history.replaceState(null, '', '/?scene=demo');
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(Animation.prototype, 'cancel').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const plain = (text: string | undefined): string => (text ?? '').split('**').join('');

describe('demo playground', () => {
  it('keeps the rail on the same groups as the phone page', () => {
    render(<DemoPlayground />);
    expect(DEMO_CHAPTERS.map((chapter) => chapter.id)).toEqual(Object.keys(DEMO_GROUPS));
    expect(groupRows().map((row) => row.querySelector('span[aria-hidden]')?.textContent)).toEqual(
      Object.values(DEMO_GROUPS).map((group) => group.tick),
    );
  });

  it('loads no app frame while the stage has no room', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect());
    render(<DemoPlayground />);
    expect(document.querySelectorAll('iframe')).toHaveLength(0);
  });

  it('opens the setup on a fresh visit, with the other groups held back', () => {
    window.sessionStorage.clear();
    render(<DemoPlayground />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Set up Goodboy');
    expect(visibleFrame().getAttribute('src')).toContain('scene=story-bring');
    expect(visibleFrame().getAttribute('src')).toContain('theme=dark');
    expect(stepStates()[0]).toBe('current');
    expect(groupRows().map((row) => row.getAttribute('data-access'))).toEqual([
      'open',
      'locked',
      'locked',
      'locked',
      'locked',
    ]);
  });

  it('opens the group named in the hash once it is reachable', () => {
    seedProgress({ ids: ['bring', 'direction'] });
    window.history.replaceState(null, '', '/?scene=demo#guide');
    render(<DemoPlayground />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Guide the work');
    expect(visibleFrame().getAttribute('src')).toContain(
      `scene=${chapterOf({ id: 'guide' }).beats[0]?.scene ?? ''}`,
    );
    expect(visibleFrame().getAttribute('src')).toContain('director=1');
  });

  it('falls back to the first group when the hash names a group that is still locked', () => {
    window.history.replaceState(null, '', '/?scene=demo#ship');
    render(<DemoPlayground />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hand off the work');
    expect(window.location.hash).toBe('#bring');
    window.history.replaceState(null, '', '/?scene=demo#get');
    cleanup();
    render(<DemoPlayground />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hand off the work');
    expect(window.location.hash).toBe('#bring');
  });

  it('falls back to the first open group, not always the first one, when the hash is locked', () => {
    seedProgress({ ids: ['bring'] });
    window.history.replaceState(null, '', '/?scene=demo#ship');
    const before = window.history.length;
    render(<DemoPlayground />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Set the direction');
    expect(window.location.hash).toBe('#direction');
    expect(window.history.length).toBe(before);
  });

  it('shows every group title with its count kept quiet', () => {
    openSteer();
    render(<DemoPlayground />);
    for (const group of Object.values(DEMO_GROUPS)) {
      expect(rowOf({ title: group.title }).textContent).toContain(group.title);
    }
    expect(rowOf({ title: DEMO_GROUPS.guide.title }).textContent).toContain(
      `0 of ${chapterOf({ id: 'guide' }).hints.length}`,
    );
  });

  it('moves to another group from its rail row and writes it to the hash', () => {
    seedProgress({ ids: ['bring'] });
    window.history.replaceState(null, '', '/?scene=demo#direction');
    render(<DemoPlayground />);
    fireEvent.click(rowOf({ title: 'Hand off the work' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hand off the work');
    expect(window.location.hash).toBe('#bring');
  });

  it('moves back to a finished group with the arrow keys and replays it, never past a locked one', () => {
    window.sessionStorage.clear();
    seedProgress({ ids: [] });
    window.history.replaceState(null, '', '/?scene=demo#bring');
    render(<DemoPlayground />);
    fireEvent.keyDown(playgroundRoot(), { key: 'ArrowRight' });
    expect(window.location.hash).toBe(`#${DEMO_CHAPTERS[1]?.id ?? ''}`);
    fireEvent.keyDown(playgroundRoot(), { key: 'ArrowLeft' });
    expect(window.location.hash).toBe(`#${DEMO_CHAPTERS[0].id}`);
    expect(stepStates().some((state) => state === 'done')).toBe(false);
    fireEvent.keyDown(playgroundRoot(), { key: 'ArrowRight' });
    expect(window.location.hash).toBe(`#${DEMO_CHAPTERS[0].id}`);
  });

  it('replays the group in a fresh frame', () => {
    render(<DemoPlayground />);
    const before = visibleFrame();
    fireEvent.keyDown(playgroundRoot(), { key: 'r' });
    expect(Array.from(document.querySelectorAll('iframe')).some((frame) => frame !== before)).toBe(
      true,
    );
  });

  it('has nothing to play or pause, and Space does nothing', () => {
    render(<DemoPlayground />);
    fireEvent.keyDown(playgroundRoot(), { key: ' ' });
    expect(screen.queryByRole('button', { name: /^(Play|Pause)$/ })).toBeNull();
  });

  it('shows the loading state until the frame reports ready', () => {
    render(<DemoPlayground />);
    expect(screen.getByRole('status').textContent).toBe('Loading the demo');
    report({ frame: visibleFrame(), type: 'ready' });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('ignores a report from a window that is not one of its frames', () => {
    render(<DemoPlayground />);
    report({ frame: visibleFrame(), type: 'ready', source: window });
    expect(screen.getByRole('status').textContent).toBe('Loading the demo');
  });

  it('plays the cues once the frame is ready and never moves on by itself', () => {
    seedProgress({ ids: ['bring', 'direction'] });
    window.history.replaceState(null, '', '/?scene=demo#guide');
    render(<DemoPlayground />);
    const board = visibleFrame();
    const post = vi.spyOn(board.contentWindow ?? window, 'postMessage');
    report({ frame: board, type: 'ready' });
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'play', generation: 0 }),
      window.location.origin,
    );
    report({ frame: board, type: 'complete' });
    elapse({ ms: 60000 });
    expect(visibleFrame()).toBe(board);
    expect(post).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'pause' }),
      window.location.origin,
    );
  });

  it('drops reports from the frame a replay left behind', () => {
    render(<DemoPlayground />);
    const first = visibleFrame();
    report({ frame: first, type: 'ready' });
    fireEvent.keyDown(playgroundRoot(), { key: 'r' });
    report({ frame: first, type: 'complete' });
    expect(Array.from(document.querySelectorAll('iframe')).some((frame) => frame !== first)).toBe(
      true,
    );
  });

  it('switches the stage to the light theme and keeps the frame it shows', () => {
    render(<DemoPlayground />);
    const before = visibleFrame();
    const src = before.getAttribute('src');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(visibleFrame()).toBe(before);
    expect(visibleFrame().getAttribute('src')).toBe(src);
    expect(screen.queryByRole('button', { name: 'Switch to dark theme' })).not.toBeNull();
  });

  it('names the group track for the visible frame once it is ready', () => {
    seedProgress({ ids: ['bring'] });
    window.history.replaceState(null, '', '/?scene=demo#direction');
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    report({ frame, type: 'ready' });
    expect(post).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'hints',
        chapterId: 'direction',
        settledIds: [],
        generation: 0,
      }),
      window.location.origin,
    );
  });

  it('drops a hint from a stale generation, from another window or for an unknown step', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const first = chapterOf({ id: 'guide' }).hints[0]?.id ?? '';
    hint({ frame, hintId: first, generation: 3 });
    hint({ frame, hintId: first, source: window });
    hint({ frame, hintId: 'not-a-hint' });
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('shows the position once, on the rail, and not in the header or the coach', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const { hints } = chapterOf({ id: 'guide' });
    for (const [index, entry] of hints.entries()) {
      hint({ frame, hintId: entry.id });
      expect(screen.getByRole('note').textContent).not.toMatch(/\bstep \d+ of\b/i);
      expect(screen.queryByTestId('demo-counter')).toBeNull();
      expect(stepStates().filter((state) => state === 'done')).toHaveLength(index);
      expect(stepStates()[index]).toBe('current');
      tried({ frame, hintId: entry.id });
      elapse({ ms: index < hints.length - 1 ? RESULT_DWELL_MS : 0 });
    }
    expect(screen.queryByTestId('demo-counter')).toBeNull();
    expect(stepStates().every((state) => state === 'done')).toBe(true);
  });

  it('credits the steps strictly in order and ignores one that is not next', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const { hints } = chapterOf({ id: 'guide' });
    tried({ frame, hintId: hints[2]?.id ?? '' });
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(0);
    tried({ frame, hintId: hints[0]?.id ?? '' });
    tried({ frame, hintId: hints[0]?.id ?? '' });
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(1);
    expect(JSON.parse(window.sessionStorage.getItem(HINT_PROGRESS_KEY) ?? '{}')).toMatchObject({
      guide: { tried: [hints[0]?.id], epoch: 0 },
    });
  });

  it('credits two steps the frame finishes in the same tick, one after the other', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const { hints } = chapterOf({ id: 'guide' });
    act(() => {
      for (const entry of [hints[0], hints[1]]) {
        window.dispatchEvent(
          new MessageEvent('message', {
            data: {
              channel: DEMO_PROTOCOL.channel,
              version: DEMO_PROTOCOL.version,
              generation: 0,
              type: 'tried',
              hintId: entry?.id ?? '',
            },
            origin: window.location.origin,
            source: frame.contentWindow,
          }),
        );
      }
    });
    expect(JSON.parse(window.sessionStorage.getItem(HINT_PROGRESS_KEY) ?? '{}')).toMatchObject({
      guide: { tried: [hints[0]?.id, hints[1]?.id], epoch: 0 },
    });
  });

  it('shows the instruction, then the result for the dwell, then the next instruction', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const { hints } = chapterOf({ id: 'guide' });
    const [first, second] = hints;
    expect(instruction()).toBe(plain(first?.instruction));
    hint({ frame, hintId: first?.id ?? '' });
    expect(instruction()).toBe(plain(first?.copy));
    tried({ frame, hintId: first?.id ?? '' });
    expect(instruction()).toBe(plain(first?.result));
    elapse({ ms: RESULT_DWELL_MS - 100 });
    expect(instruction()).toBe(plain(first?.result));
    hint({ frame, hintId: null, rect: null });
    elapse({ ms: 200 });
    expect(instruction()).toBe(plain(first?.result));
    hint({ frame, hintId: second?.id ?? '' });
    expect(instruction()).toBe(plain(second?.copy));
  });

  it('keeps the last result in the header until the next group opens by itself', () => {
    seedProgress({ ids: ['bring'] });
    const { hints } = chapterOf({ id: 'direction' });
    window.history.replaceState(null, '', '/?scene=demo#direction');
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    for (const entry of hints.slice(0, -1)) {
      tried({ frame, hintId: entry.id });
    }
    elapse({ ms: RESULT_DWELL_MS });
    const last = hints.at(-1);
    hint({ frame, hintId: last?.id ?? '' });
    tried({ frame, hintId: last?.id ?? '' });
    expect(instruction()).toBe(plain(last?.result));
    elapse({ ms: (last === undefined ? RESULT_DWELL_MS : dwellOf({ hint: last })) - 1 });
    expect(instruction()).toBe(plain(last?.result));
    expect(window.location.hash).toBe('#direction');
    elapse({ ms: 1 });
    expect(window.location.hash).toBe('#guide');
    expect(instruction()).not.toContain('Done.');
  });

  it('keeps the result line until the next control is on screen', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const [first, second] = chapterOf({ id: 'guide' }).hints;
    hint({ frame, hintId: first?.id ?? '' });
    tried({ frame, hintId: first?.id ?? '' });
    hint({ frame, hintId: null, rect: null });
    elapse({ ms: RESULT_DWELL_MS + 5000 });
    expect(instruction()).toBe(plain(first?.result));
    hint({ frame, hintId: second?.id ?? '' });
    expect(instruction()).toBe(plain(second?.copy));
  });

  it('never moves focus when a hint opens or hides', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const before = document.activeElement;
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    expect(document.activeElement).toBe(before);
    fireEvent.keyDown(playgroundRoot(), { key: 'Escape' });
    expect(document.activeElement).toBe(before);
  });

  it('shows no hint while the frame holds the next one back', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const first = chapterOf({ id: 'guide' }).hints[0]?.id ?? '';
    hint({ frame, hintId: first });
    expect(screen.queryByTestId('demo-coach-mark')).not.toBeNull();
    hint({ frame, hintId: null, rect: null });
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByTestId('demo-coach-mark')).toBeNull();
  });

  it('shows no hint for a step that is not the next one', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[2]?.id ?? '' });
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('offers Show control for a hint whose control is scrolled away, without a way to skip it', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    report({ frame, type: 'ready' });
    const first = chapterOf({ id: 'guide' }).hints[0];
    hint({ frame, hintId: first?.id ?? '', rect: null, isOffscreen: true });
    expect(screen.queryByTestId('demo-coach-mark')).toBeNull();
    const slot = screen.getByRole('note', { name: 'Hint' });
    expect(slot.textContent).toContain(first?.copy ?? '');
    expect(screen.queryByRole('button', { name: 'Skip hint' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show control' }));
    expect(post).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'reveal', hintId: first?.id, generation: 0 }),
      window.location.origin,
    );
  });

  it('puts the hint in the dock below the stage, without a step count', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const first = chapterOf({ id: 'guide' }).hints[0];
    hint({ frame, hintId: first?.id ?? '' });
    const note = screen.getByRole('note');
    expect(note.textContent).toContain(first?.copy ?? '');
    expect(screen.getByTestId('demo-stage').contains(note)).toBe(false);
    expect(screen.getByTestId('demo-coach-mark').contains(note)).toBe(false);
    expect(within(note).queryByRole('button', { name: 'Skip hint' })).toBeNull();
  });

  it('keeps the coach when the visitor clicks a control that opens nothing new, as the composer', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const first = chapterOf({ id: 'guide' }).hints[0]?.id ?? '';
    hint({ frame, hintId: first, isClicked: true });
    expect(screen.queryByRole('note')).not.toBeNull();
  });

  it('lifts the coach once the visitor presses the control, so it never covers what opens', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const [firstHint, second] = chapterOf({ id: 'guide' }).hints;
    tried({ frame, hintId: firstHint?.id ?? '' });
    elapse({ ms: firstHint === undefined ? RESULT_DWELL_MS : dwellOf({ hint: firstHint }) });
    hint({ frame, hintId: second?.id ?? '' });
    expect(screen.queryByRole('note')).not.toBeNull();
    hint({ frame, hintId: second?.id ?? '', isClicked: true, isPressed: true });
    expect(screen.queryByRole('note')).toBeNull();
    expect(instruction()).toBe(plain(second?.progressCopy ?? second?.instruction));
  });

  describe('while the pressed step is running', () => {
    const answerStep = chapterOf({ id: 'guide' }).hints[1];
    const choose = chapterOf({ id: 'guide' }).hints[0];

    type OpenParams = {
      readonly doneCount: number;
    };

    const openDirection = ({ doneCount }: OpenParams) => {
      openSteer();
      render(<DemoPlayground />);
      const frame = visibleFrame();
      report({ frame, type: 'ready' });
      for (const entry of chapterOf({ id: 'guide' }).hints.slice(0, doneCount)) {
        tried({ frame, hintId: entry.id });
        elapse({ ms: dwellOf({ hint: entry }) });
      }
      return frame;
    };

    it('says what the work is doing once the visitor has pressed the control', () => {
      const frame = openDirection({ doneCount: 1 });
      hint({ frame, hintId: answerStep?.id ?? '' });
      expect(instruction()).toBe(plain(answerStep?.copy));
      hint({ frame, hintId: answerStep?.id ?? '', isClicked: true, isPressed: true });
      expect(instruction()).toBe(plain(answerStep?.progressCopy ?? answerStep?.progress));
      hint({ frame, hintId: null, rect: null });
      expect(instruction()).toBe(plain(answerStep?.progressCopy ?? answerStep?.progress));
    });

    it('shows the progress line in the dock while the step runs, never a stale slot', () => {
      const frame = openDirection({ doneCount: 1 });
      hint({ frame, hintId: answerStep?.id ?? '' });
      expect(screen.queryByRole('status')).toBeNull();
      hint({
        frame,
        hintId: answerStep?.id ?? '',
        rect: null,
        isOffscreen: true,
        isClicked: true,
        isPressed: true,
      });
      const pill = screen.getByTestId('demo-dock');
      expect(pill.getAttribute('role')).toBe('status');
      expect(screen.getByTestId('demo-stage').contains(pill)).toBe(false);
      expect(pill.textContent).toBe(answerStep?.progressCopy ?? answerStep?.progress);
      expect(screen.queryByTestId('demo-coach-mark')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Show control' })).toBeNull();
      tried({ frame, hintId: answerStep?.id ?? '' });
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('drops the result of the earlier step as soon as the next control is pressed', () => {
      const frame = openDirection({ doneCount: 0 });
      tried({ frame, hintId: choose?.id ?? '' });
      expect(instruction()).toBe(plain(choose?.result));
      hint({ frame, hintId: answerStep?.id ?? '', isClicked: true, isPressed: true });
      expect(instruction()).toBe(plain(answerStep?.progressCopy ?? answerStep?.progress));
    });
  });

  it('draws one outline on the target and every sentence below the stage', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    expect(screen.queryByTestId('demo-coach-mark')).toBeNull();
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    const stage = screen.getByTestId('demo-stage');
    const layer = screen.getByTestId('demo-coach-mark');
    expect(layer.children).toHaveLength(1);
    expect(layer.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    expect(within(stage).queryByRole('note')).toBeNull();
    expect(within(stage).queryByRole('button')).toBeNull();
    expect(screen.queryByTestId('demo-spotlight')).toBeNull();
    expect(stage.contains(screen.getByTestId('demo-dock'))).toBe(false);
  });

  it('leaves the rail and the top bar at full strength while a hint shows', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    expect(document.querySelector('[data-quiet]')).toBeNull();
  });

  it('tracks the hints again and drops a stale hint once the frame reloads', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    report({ frame, type: 'ready' });
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    expect(screen.queryByRole('note')).not.toBeNull();
    report({ frame, type: 'ready' });
    expect(screen.queryByRole('note')).toBeNull();
    const tracks = post.mock.calls.filter(
      ([message]) => typeof message === 'object' && message !== null && message.type === 'hints',
    );
    expect(tracks).toHaveLength(2);
  });

  it('plays a reloaded frame again', () => {
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    report({ frame, type: 'ready' });
    report({ frame, type: 'ready' });
    const plays = post.mock.calls.filter(
      ([message]) => typeof message === 'object' && message !== null && message.type === 'play',
    );
    expect(plays).toHaveLength(2);
  });

  it('dismisses only the open hint with Escape, leaves the hints on and brings it back with H', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    fireEvent.keyDown(playgroundRoot(), { key: 'Escape' });
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show hints' })).toBeNull();
    within(topBar()).getByRole('button', { name: 'Hide hints' });
    expect(instruction()).toBe(plain(chapterOf({ id: 'guide' }).hints[0]?.instruction));
    fireEvent.keyDown(playgroundRoot(), { key: 'h' });
    expect(screen.queryByRole('note')).not.toBeNull();
  });

  it('dismisses only the open hint with the coach X and shows the next one', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const [first, second] = chapterOf({ id: 'guide' }).hints;
    hint({ frame, hintId: first?.id ?? '' });
    fireEvent.click(within(screen.getByRole('note')).getByRole('button', { name: 'Dismiss hint' }));
    expect(screen.queryByRole('note')).toBeNull();
    within(topBar()).getByRole('button', { name: 'Hide hints' });
    expect(screen.queryByRole('button', { name: 'Show hints' })).toBeNull();
    tried({ frame, hintId: first?.id ?? '' });
    elapse({ ms: RESULT_DWELL_MS });
    hint({ frame, hintId: second?.id ?? '' });
    expect(screen.getByRole('note').textContent).toContain(second?.copy ?? '');
  });

  it('offers Show hint in the top bar while the open hint is dismissed and brings it back', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    expect(within(topBar()).queryByRole('button', { name: 'Show hint' })).toBeNull();
    fireEvent.click(within(screen.getByRole('note')).getByRole('button', { name: 'Dismiss hint' }));
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(within(topBar()).getByRole('button', { name: 'Show hint' }));
    expect(screen.queryByRole('note')).not.toBeNull();
    expect(within(topBar()).queryByRole('button', { name: 'Show hint' })).toBeNull();
    within(topBar()).getByRole('button', { name: 'Hide hints' });
  });

  it('turns the hints off and back on from the wrapper and keeps that in the tab', () => {
    openSteer();
    const view = render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const first = chapterOf({ id: 'guide' }).hints[0]?.id ?? '';
    hint({ frame, hintId: first });
    screen.getByRole('note');
    fireEvent.click(within(topBar()).getByRole('button', { name: 'Hide hints' }));
    expect(screen.queryByRole('note')).toBeNull();
    view.unmount();
    openSteer();
    render(<DemoPlayground />);
    report({ frame: visibleFrame(), type: 'ready' });
    hint({ frame: visibleFrame(), hintId: first });
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show hints' }));
    screen.getByRole('note');
  });

  it('keeps progress in the tab and never in the shared storage', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    tried({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    expect(window.sessionStorage.getItem(HINT_PROGRESS_KEY)).not.toBeNull();
    expect(window.localStorage.getItem(HINT_PROGRESS_KEY)).toBeNull();
  });

  it('starts a new tab with nothing done', () => {
    openSteer();
    const view = render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    tried({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(1);
    view.unmount();
    window.sessionStorage.clear();
    openSteer();
    render(<DemoPlayground />);
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(0);
  });

  it('works without storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    tried({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(1);
  });

  it('keeps a finished group and drops the progress of an unfinished one on load', () => {
    window.sessionStorage.setItem(
      HINT_PROGRESS_KEY,
      JSON.stringify({
        bring: { tried: idsOf({ id: 'bring' }), epoch: 0 },
        direction: { tried: idsOf({ id: 'direction' }), epoch: 0 },
        guide: { tried: idsOf({ id: 'guide' }).slice(0, 1), epoch: 3 },
      }),
    );
    window.history.replaceState(null, '', '/?scene=demo#guide');
    render(<DemoPlayground />);
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(0);
    expect(rowOf({ title: 'Hand off the work' }).textContent).toContain(
      `${chapterOf({ id: 'bring' }).hints.length} of ${chapterOf({ id: 'bring' }).hints.length}`,
    );
    expect(JSON.parse(window.sessionStorage.getItem(HINT_PROGRESS_KEY) ?? '{}')).toEqual({
      bring: { tried: idsOf({ id: 'bring' }), epoch: 0 },
      direction: { tried: idsOf({ id: 'direction' }), epoch: 0 },
      guide: { tried: [], epoch: 3 },
    });
  });

  it('resets only this group on replay', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    for (const entry of chapterOf({ id: 'guide' }).hints.slice(0, 2)) {
      tried({ frame, hintId: entry.id });
    }
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(2);
    fireEvent.keyDown(playgroundRoot(), { key: 'r' });
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(0);
    expect(rowOf({ title: 'Guide the work' }).textContent).toContain(
      `0 of ${chapterOf({ id: 'guide' }).hints.length}`,
    );
  });

  it('restarts at the first step of the first group and clears every group', () => {
    seedProgress({ ids: ['bring', 'direction'] });
    window.history.replaceState(null, '', '/?scene=demo#guide');
    render(<DemoPlayground />);
    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Set up Goodboy');
    expect(window.location.hash).toBe('#setup');
    expect(stepStates()[0]).toBe('current');
    expect(stepStates().filter((state) => state === 'done')).toHaveLength(0);
    expect(rowOf({ title: 'Hand off the work' }).getAttribute('data-access')).toBe('locked');
    expect(rowOf({ title: 'Set up Goodboy' }).textContent).toContain(
      `0 of ${chapterOf({ id: 'setup' }).hints.length}`,
    );
  });

  it('restarts the first group in a fresh frame when it is already open', () => {
    render(<DemoPlayground />);
    const before = visibleFrame();
    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(Array.from(document.querySelectorAll('iframe')).some((frame) => frame !== before)).toBe(
      true,
    );
  });
});
