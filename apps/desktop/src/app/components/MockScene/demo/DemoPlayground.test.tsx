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
import { STUCK_LINE } from './hints/stepLineOf';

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
  readonly workingIndex?: number;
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
  workingIndex,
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
          workingIndex,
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
  const id = window.location.hash.replace('#', '');
  const stored = JSON.parse(window.sessionStorage.getItem(HINT_PROGRESS_KEY) ?? '{}');
  const chapter = DEMO_CHAPTERS.find((entry) => entry.id === id) ?? chapterOf({ id: SETUP_ID });
  const done = (stored[chapter.id]?.tried ?? []).length;
  return chapter.hints.map((_, index) => {
    if (index < done) {
      return 'done';
    }
    return index === done ? 'current' : 'todo';
  });
};

const instruction = (): string => screen.queryByTestId('demo-instruction')?.textContent ?? '';

const dismiss = (): HTMLElement | null => screen.queryByRole('button', { name: 'Dismiss hint' });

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

  it('names every part on the rail, with a tick on a finished one and no count', () => {
    openSteer();
    render(<DemoPlayground />);
    expect(groupRows().map((row) => row.textContent)).toEqual(
      Object.values(DEMO_GROUPS).map((group) => `${group.tick}${group.title}`),
    );
    expect(groupRows().map((row) => row.querySelector('svg') !== null)).toEqual(
      groupRows().map((row) => row.getAttribute('data-access') === 'done'),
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
    expect(screen.queryByText('Loading the demo')).not.toBeNull();
    report({ frame: visibleFrame(), type: 'ready' });
    expect(screen.queryByText('Loading the demo')).toBeNull();
  });

  it('ignores a report from a window that is not one of its frames', () => {
    render(<DemoPlayground />);
    report({ frame: visibleFrame(), type: 'ready', source: window });
    expect(screen.queryByText('Loading the demo')).not.toBeNull();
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
    expect(screen.queryByTestId('demo-coach-mark')).toBeNull();
  });

  it('counts the steps over all the parts, in the dock only', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const all = DEMO_CHAPTERS.flatMap((chapter) => chapter.hints.map((entry) => entry.id));
    const { hints } = chapterOf({ id: 'guide' });
    for (const [index, entry] of hints.entries()) {
      hint({ frame, hintId: entry.id });
      expect(screen.getByTestId('demo-dock').textContent).toBe(
        `${all.indexOf(entry.id) + 1} of ${all.length}${plain(entry.instruction)}`,
      );
      expect(railOf().textContent).not.toMatch(/\d+ of \d+/);
      expect(stepStates().filter((state) => state === 'done')).toHaveLength(index);
      tried({ frame, hintId: entry.id });
      if (entry !== hints.at(-1)) {
        elapse({ ms: 0 });
      }
    }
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

  it('keeps the button in the sentence until the press, then goes on with the next control', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const [, second, third] = chapterOf({ id: 'guide' }).hints;
    tried({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    elapse({ ms: 0 });
    hint({ frame, hintId: second?.id ?? '' });
    expect(instruction()).toBe(plain(second?.instruction));
    hint({ frame, hintId: second?.id ?? '', isClicked: true, workingIndex: 0 });
    expect(instruction()).toBe(second?.working?.[0]?.text);
    tried({ frame, hintId: second?.id ?? '' });
    hint({ frame, hintId: null, rect: null });
    elapse({ ms: 200 });
    expect(instruction()).toBe(second?.working?.at(-1)?.text);
    hint({ frame, hintId: third?.id ?? '' });
    expect(instruction()).toBe(plain(third?.instruction));
  });

  it('says so when a step runs past its limit, and Restart starts over', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const [first, second] = chapterOf({ id: 'guide' }).hints;
    tried({ frame, hintId: first?.id ?? '' });
    elapse({ ms: 0 });
    hint({ frame, hintId: second?.id ?? '', isClicked: true, workingIndex: 0 });
    elapse({ ms: (second?.limitMs ?? 0) - 1 });
    expect(instruction()).toBe(second?.working?.[0]?.text);
    elapse({ ms: 1 });
    expect(instruction()).toBe(plain(STUCK_LINE));
    fireEvent.click(within(topBar()).getByRole('button', { name: 'Restart' }));
    expect(window.location.hash).toBe(`#${SETUP_ID}`);
    expect(instruction()).not.toBe(plain(STUCK_LINE));
  });

  it('opens the next part at once when the last step of this one is done', () => {
    seedProgress({ ids: ['bring'] });
    window.history.replaceState(null, '', '/?scene=demo#direction');
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    for (const entry of chapterOf({ id: 'direction' }).hints) {
      tried({ frame, hintId: entry.id });
    }
    elapse({ ms: 0 });
    expect(window.location.hash).toBe('#guide');
  });

  it('asks the app to move the focus only after the visitor pressed something', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    const post = vi.spyOn(frame.contentWindow ?? window, 'postMessage');
    report({ frame, type: 'ready' });
    const [first] = chapterOf({ id: 'guide' }).hints;
    hint({ frame, hintId: first?.id ?? '' });
    const lastTrack = () =>
      post.mock.calls
        .map(([message]) => message)
        .filter((message) => message.type === 'hints')
        .at(-1);
    expect(lastTrack()).toMatchObject({ isFocusing: false });
    hint({ frame, hintId: first?.id ?? '', isClicked: true });
    expect(lastTrack()).toMatchObject({ isFocusing: true });
    fireEvent.click(within(topBar()).getByRole('button', { name: 'Hide hints' }));
    expect(lastTrack()).toMatchObject({ isFocusing: false });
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
    expect(dismiss()).toBeNull();
    expect(screen.queryByTestId('demo-coach-mark')).toBeNull();
  });

  it('shows no hint for a step that is not the next one', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[2]?.id ?? '' });
    expect(dismiss()).toBeNull();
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
    expect(instruction()).toBe(plain(first?.instruction));
    expect(screen.queryByRole('button', { name: 'Skip hint' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show control' }));
    expect(post).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'reveal', hintId: first?.id, generation: 0 }),
      window.location.origin,
    );
  });

  it('puts the line in the dock below the stage', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    const dock = screen.getByTestId('demo-dock');
    expect(screen.getByTestId('demo-stage').contains(dock)).toBe(false);
    expect(screen.getByTestId('demo-coach-mark').contains(dock)).toBe(false);
    expect(within(dock).queryByRole('button', { name: 'Skip hint' })).toBeNull();
  });

  it('keeps the coach when the visitor clicks a control that opens nothing new, as the composer', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const first = chapterOf({ id: 'guide' }).hints[0]?.id ?? '';
    hint({ frame, hintId: first, isClicked: true });
    expect(dismiss()).not.toBeNull();
  });

  it('lifts the coach once the visitor presses the control, so it never covers what opens', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const [firstHint, second] = chapterOf({ id: 'guide' }).hints;
    tried({ frame, hintId: firstHint?.id ?? '' });
    elapse({ ms: 0 });
    hint({ frame, hintId: second?.id ?? '' });
    expect(dismiss()).not.toBeNull();
    hint({ frame, hintId: second?.id ?? '', isClicked: true, isPressed: true });
    expect(dismiss()).toBeNull();
  });

  it('lifts the outline and the X while the step runs, also when its control is gone', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const [first, second] = chapterOf({ id: 'guide' }).hints;
    tried({ frame, hintId: first?.id ?? '' });
    elapse({ ms: 0 });
    hint({
      frame,
      hintId: second?.id ?? '',
      rect: null,
      isOffscreen: true,
      isClicked: true,
      isPressed: true,
      workingIndex: 0,
    });
    expect(screen.queryByTestId('demo-coach-mark')).toBeNull();
    expect(dismiss()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show control' })).toBeNull();
    hint({ frame, hintId: null, rect: null, workingIndex: 0 });
    expect(instruction()).toBe(second?.working?.[0]?.text);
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
    expect(dismiss()).not.toBeNull();
    report({ frame, type: 'ready' });
    expect(dismiss()).toBeNull();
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
    expect(dismiss()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show hints' })).toBeNull();
    within(topBar()).getByRole('button', { name: 'Hide hints' });
    expect(instruction()).toBe(plain(chapterOf({ id: 'guide' }).hints[0]?.instruction));
    fireEvent.keyDown(playgroundRoot(), { key: 'h' });
    expect(dismiss()).not.toBeNull();
  });

  it('dismisses only the open hint with the coach X and shows the next one', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    const [first, second] = chapterOf({ id: 'guide' }).hints;
    hint({ frame, hintId: first?.id ?? '' });
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss hint' }));
    expect(dismiss()).toBeNull();
    within(topBar()).getByRole('button', { name: 'Hide hints' });
    expect(screen.queryByRole('button', { name: 'Show hints' })).toBeNull();
    tried({ frame, hintId: first?.id ?? '' });
    elapse({ ms: 0 });
    hint({ frame, hintId: second?.id ?? '' });
    expect(instruction()).toBe(plain(second?.instruction));
    expect(dismiss()).not.toBeNull();
  });

  it('offers Show hint in the top bar while the open hint is dismissed and brings it back', () => {
    openSteer();
    render(<DemoPlayground />);
    const frame = visibleFrame();
    report({ frame, type: 'ready' });
    hint({ frame, hintId: chapterOf({ id: 'guide' }).hints[0]?.id ?? '' });
    expect(within(topBar()).queryByRole('button', { name: 'Show hint' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss hint' }));
    expect(dismiss()).toBeNull();
    fireEvent.click(within(topBar()).getByRole('button', { name: 'Show hint' }));
    expect(dismiss()).not.toBeNull();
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
    expect(dismiss()).not.toBeNull();
    fireEvent.click(within(topBar()).getByRole('button', { name: 'Hide hints' }));
    expect(dismiss()).toBeNull();
    view.unmount();
    openSteer();
    render(<DemoPlayground />);
    report({ frame: visibleFrame(), type: 'ready' });
    hint({ frame: visibleFrame(), hintId: first });
    expect(dismiss()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show hints' }));
    expect(dismiss()).not.toBeNull();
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
    expect(rowOf({ title: 'Hand off the work' }).getAttribute('data-access')).toBe('done');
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
