// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { DemoHint } from '../hints/demoHintTypes';
import { createHintEngine } from './createHintEngine';
import type { DemoHintReport } from './demoProtocol';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  document.body.innerHTML = '';
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(100, 200, 40, 24),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type StepParams = Partial<DemoHint> & {
  readonly id: string;
};

const step = ({ id, ...overrides }: StepParams): DemoHint => ({
  id,
  instruction: `Do ${id}.`,
  limitMs: 8000,
  beat: 0,
  anchor: `#${id}`,
  revealWhen: () => true,
  doneWhen: ({ isAnchorClicked }) => isAnchorClicked,
  ...overrides,
});

const BUTTONS = `
  <button type="button" id="open">Open</button>
  <button type="button" id="read">Read</button>
  <button type="button" id="keep">Keep</button>
`;

const STORY: ReadonlyArray<DemoHint> = [
  step({ id: 'open' }),
  step({ id: 'read' }),
  step({ id: 'keep' }),
];

type TrackParams = {
  readonly chapterId: string;
};

type EngineParams = {
  readonly hints: ReadonlyArray<DemoHint>;
};

type GenerationParams = {
  readonly next: number;
};

const engineFor = ({ hints }: EngineParams) => {
  const reports: DemoHintReport[] = [];
  let generation = 0;
  const engine = createHintEngine({
    store,
    view: window,
    generation: () => generation,
    hintsOf: ({ chapterId }: TrackParams) => (chapterId === 'test' ? hints : []),
    onReport: ({ report }) => reports.push(report),
  });
  const shown = (): ReadonlyArray<string | null> =>
    reports.flatMap((report) => (report.type === 'anchor' ? [report.hintId] : []));
  const tried = (): ReadonlyArray<string> =>
    reports.flatMap((report) => (report.type === 'tried' ? [report.hintId] : []));
  const setGeneration = ({ next }: GenerationParams) => {
    generation = next;
  };
  return { engine, reports, shown, tried, setGeneration };
};

const frame = async (): Promise<void> => {
  await Promise.resolve();
  vi.advanceTimersByTime(40);
};

const dwell = async (): Promise<void> => {
  await Promise.resolve();
  vi.advanceTimersByTime(2700);
};

type ClickParams = {
  readonly selector: string;
  readonly isTrusted?: boolean;
};

const click = ({ selector, isTrusted = true }: ClickParams): void => {
  const event = new MouseEvent('click', { bubbles: true });
  Object.defineProperty(event, 'isTrusted', { value: isTrusted });
  document.querySelector(selector)?.dispatchEvent(event);
};

describe('the hint engine', () => {
  it('follows a control that moves without any change to the page', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, reports } = engineFor({ hints: STORY });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(
      new DOMRect(100, 300, 40, 24),
    );
    vi.advanceTimersByTime(300);
    expect(reports.at(-1)).toMatchObject({ type: 'anchor', rect: { y: 300 } });
    engine.dispose();
  });

  it('stays silent until the shell names a track', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, reports } = engineFor({ hints: STORY });
    await frame();
    expect(reports).toEqual([]);
    engine.dispose();
  });

  it('lights only the first step that is not settled, even when a later control is on screen', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, reports, shown } = engineFor({ hints: STORY });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    expect(shown().at(-1)).toBe('open');
    expect(reports.at(-1)).toMatchObject({
      type: 'anchor',
      rect: { x: 100, y: 200, width: 40, height: 24 },
    });
    document.querySelector('#open')?.remove();
    await frame();
    expect(shown().at(-1)).toBeNull();
    engine.dispose();
  });

  it('never credits a later step before the earlier one is done', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, tried } = engineFor({ hints: STORY });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    click({ selector: '#keep' });
    await frame();
    expect(tried()).toEqual([]);
    click({ selector: '#open' });
    await frame();
    expect(tried()).toEqual(['open']);
    await dwell();
    click({ selector: '#read' });
    await frame();
    expect(tried()).toEqual(['open', 'read']);
    engine.dispose();
  });

  it('credits steps whose result is already on screen in one pass, in order', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, tried } = engineFor({
      hints: [
        step({ id: 'open', doneWhen: () => true }),
        step({ id: 'read', doneWhen: () => true }),
      ],
    });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    expect(tried()).toEqual(['open', 'read']);
    engine.dispose();
  });

  it('lights the next step in the same frame the previous one is done, with no wait', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, shown } = engineFor({ hints: STORY });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    click({ selector: '#open' });
    await frame();
    expect(shown().at(-1)).toBe('read');
    engine.dispose();
  });

  it('counts from when a step became eligible, not from a store that was still loading', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, tried } = engineFor({
      hints: [
        step({
          id: 'open',
          revealWhen: ({ state }) => state.sessions.length > 0,
          doneWhen: ({ state, start }) => state.sessions.length > start.sessions.length,
        }),
      ],
    });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    store.setState({ sessions: [aSession({ goal: 'First' })] });
    await frame();
    expect(tried()).toEqual([]);
    store.setState({ sessions: [aSession({ goal: 'First' }), aSession({ goal: 'Second' })] });
    await frame();
    expect(tried()).toEqual(['open']);
    engine.dispose();
  });

  it('skips settled steps and offers them again after a reset of the track', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, shown } = engineFor({ hints: STORY });
    engine.setTrack({ chapterId: 'test', settledIds: ['open'] });
    await frame();
    expect(shown().at(-1)).toBe('read');
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    expect(shown().at(-1)).toBe('open');
    engine.dispose();
  });

  it('tags reports with the generation and forgets progress made before a restart', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, reports, tried, setGeneration } = engineFor({ hints: STORY });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    click({ selector: '#open' });
    await frame();
    expect(tried()).toEqual(['open']);
    setGeneration({ next: 1 });
    engine.reset();
    await frame();
    expect(reports.at(-1)).toMatchObject({ type: 'anchor', generation: 1, hintId: 'open' });
    click({ selector: '#open' });
    await frame();
    expect(tried()).toEqual(['open', 'open']);
    engine.dispose();
  });

  it('says the visitor clicked the lit control, so the shell can lift the spotlight', async () => {
    document.body.innerHTML = BUTTONS;
    const { engine, reports } = engineFor({
      hints: [step({ id: 'open', doneWhen: () => false })],
    });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    await frame();
    expect(reports.at(-1)).toMatchObject({ type: 'anchor', hintId: 'open', isClicked: false });
    click({ selector: '#open', isTrusted: false });
    await frame();
    expect(reports.at(-1)).toMatchObject({ hintId: 'open', isClicked: false });
    click({ selector: '#open' });
    await frame();
    expect(reports.at(-1)).toMatchObject({ type: 'anchor', hintId: 'open', isClicked: true });
    engine.dispose();
  });

  it('reports the press in the same tick as the click, before the control can go away', () => {
    document.body.innerHTML = BUTTONS;
    const { engine, reports } = engineFor({
      hints: [step({ id: 'open', doneWhen: () => false })],
    });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    vi.advanceTimersByTime(40);
    expect(reports.at(-1)).toMatchObject({ hintId: 'open', isClicked: false });
    click({ selector: '#open' });
    expect(reports.at(-1)).toMatchObject({
      type: 'anchor',
      hintId: 'open',
      isClicked: true,
      isPressed: true,
    });
    engine.dispose();
  });

  it('does not count a click on a way back as the press of the step', () => {
    document.body.innerHTML = BUTTONS;
    const { engine, reports } = engineFor({
      hints: [
        step({
          id: 'keep',
          anchor: ({ root }) => (root.querySelector('#keep') === null ? '#open' : '#keep'),
          press: '#keep',
          doneWhen: () => false,
        }),
      ],
    });
    document.querySelector('#keep')?.remove();
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    vi.advanceTimersByTime(20);
    click({ selector: '#open' });
    vi.advanceTimersByTime(20);
    expect(reports.at(-1)).toMatchObject({ hintId: 'keep', isClicked: false });
    engine.dispose();
  });

  it('reports the press even when the control is removed by the click itself', () => {
    document.body.innerHTML = BUTTONS;
    document.querySelector('#open')?.addEventListener('click', () => {
      document.querySelector('#open')?.remove();
    });
    const { engine, reports } = engineFor({
      hints: [step({ id: 'open', doneWhen: () => false })],
    });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    vi.advanceTimersByTime(20);
    click({ selector: '#open' });
    vi.advanceTimersByTime(20);
    const anchors = reports.filter((report) => report.type === 'anchor');
    expect(anchors.some((report) => report.hintId === 'open' && report.isClicked === true)).toBe(
      true,
    );
    engine.dispose();
  });

  it('lifts the press once the lit control is another one, so the coach can come back to it', () => {
    document.body.innerHTML = '<button type="button" id="open">Open</button>';
    const { engine, reports } = engineFor({
      hints: [
        step({
          id: 'open',
          anchor: () => (document.querySelector('#drawer') === null ? '#open' : '#drawer'),
          doneWhen: () => false,
        }),
      ],
    });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    vi.advanceTimersByTime(20);
    click({ selector: '#open' });
    expect(reports.at(-1)).toMatchObject({ hintId: 'open', isPressed: true });
    document.body.insertAdjacentHTML(
      'beforeend',
      '<button type="button" id="drawer">Drawer</button>',
    );
    vi.advanceTimersByTime(300);
    expect(reports.at(-1)).toMatchObject({ hintId: 'open', isPressed: false });
    document.querySelector('#drawer')?.remove();
    vi.advanceTimersByTime(300);
    expect(reports.at(-1)).toMatchObject({ hintId: 'open', isPressed: false });
    engine.dispose();
  });

  it('keeps the press once the pressed control is gone, so its coach never comes back', () => {
    document.body.innerHTML =
      '<div id="screen"><button type="button" id="open">Open</button></div>';
    const { engine, reports } = engineFor({ hints: [step({ id: 'open', doneWhen: () => false })] });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    vi.advanceTimersByTime(40);
    click({ selector: '#open' });
    expect(reports.at(-1)).toMatchObject({ hintId: 'open', isPressed: true });
    const screenRoot = document.querySelector('#screen');
    if (screenRoot === null) {
      throw new Error('missing screen');
    }
    screenRoot.innerHTML = '<button type="button" id="open">Creating</button>';
    vi.advanceTimersByTime(300);
    expect(reports.at(-1)).toMatchObject({ hintId: 'open', isClicked: true, isPressed: true });
    engine.dispose();
  });

  it('lights the way back after the pressed control is gone, then its own control again', () => {
    document.body.innerHTML = '<button type="button" id="keep">Keep</button>';
    const { engine, reports } = engineFor({
      hints: [step({ id: 'keep', recoveryAnchor: '#open', doneWhen: () => false })],
    });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    vi.advanceTimersByTime(40);
    click({ selector: '#keep' });
    expect(reports.at(-1)).toMatchObject({ hintId: 'keep', isPressed: true });
    document.body.innerHTML = '<button type="button" id="open">Open</button>';
    vi.advanceTimersByTime(300);
    expect(reports.at(-1)).toMatchObject({ hintId: 'keep', isRecovering: true, isPressed: false });
    document.body.innerHTML = '<button type="button" id="keep">Keep</button>';
    vi.advanceTimersByTime(300);
    expect(reports.at(-1)).toMatchObject({ hintId: 'keep', isRecovering: false, isPressed: false });
    engine.dispose();
  });

  it('flags a control scrolled out of view and scrolls it in on request', async () => {
    document.body.innerHTML = BUTTONS;
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this.tagName === 'BUTTON'
        ? new DOMRect(100, window.innerHeight + 400, 40, 24)
        : new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    });
    const { engine, reports } = engineFor({ hints: STORY });
    engine.setTrack({ chapterId: 'test', settledIds: [] });
    for (let count = 0; count < 8; count += 1) {
      await frame();
    }
    expect(reports.at(-1)).toMatchObject({
      type: 'anchor',
      hintId: 'open',
      rect: null,
      isOffscreen: true,
    });
    engine.reveal({ hintId: 'open' });
    expect(scrolled).toHaveBeenCalledWith({ block: 'center', inline: 'nearest' });
    engine.dispose();
  });

  describe('way back', () => {
    const recovering = (): DemoHint =>
      step({ id: 'keep', recoveryAnchor: '#open', doneWhen: () => false });

    it('lights the way back when the step has lost its own control, and says so', async () => {
      document.body.innerHTML = '<button type="button" id="open">Open</button>';
      const { engine, reports } = engineFor({ hints: [recovering()] });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      await frame();
      expect(reports.at(-1)).toMatchObject({
        type: 'anchor',
        hintId: 'keep',
        rect: { x: 100, y: 200 },
        isRecovering: true,
      });
      document.body.insertAdjacentHTML('beforeend', '<button type="button" id="keep">K</button>');
      await frame();
      expect(reports.at(-1)).toMatchObject({ hintId: 'keep', isRecovering: false });
      engine.dispose();
    });

    it('does not count a press on the way back as the press of the step', async () => {
      document.body.innerHTML = '<button type="button" id="open">Open</button>';
      const { engine, reports } = engineFor({ hints: [recovering()] });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      await frame();
      click({ selector: '#open' });
      await frame();
      expect(reports.at(-1)).toMatchObject({ hintId: 'keep', isClicked: false, isPressed: false });
      engine.dispose();
    });
  });

  describe('arrival', () => {
    type RowParams = {
      readonly y: number;
    };

    const placeAt = ({ y }: RowParams): void => {
      vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(
        new DOMRect(100, y, 40, 24),
      );
    };

    const nextFrame = (): void => {
      vi.advanceTimersByTime(16);
    };

    const placed = (reports: ReadonlyArray<DemoHintReport>) =>
      reports.filter((report) => report.type === 'anchor' && report.rect !== null);

    it('shows a new hint once, after its control held still for two frames', () => {
      document.body.innerHTML = BUTTONS;
      const { engine, reports } = engineFor({ hints: STORY });
      placeAt({ y: 100 });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      nextFrame();
      placeAt({ y: 150 });
      nextFrame();
      placeAt({ y: 200 });
      nextFrame();
      expect(placed(reports)).toEqual([]);
      nextFrame();
      expect(placed(reports)).toHaveLength(1);
      expect(placed(reports)[0]).toMatchObject({ hintId: 'open', rect: { y: 200 } });
      engine.dispose();
    });

    it('holds a new hint while its control slides, and shows it once where it stops', () => {
      document.body.innerHTML = BUTTONS;
      const { engine, reports } = engineFor({ hints: STORY });
      placeAt({ y: 40 });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      for (const y of [80, 140, 210, 290, 360, 400]) {
        nextFrame();
        placeAt({ y });
      }
      expect(placed(reports)).toEqual([]);
      for (let frame = 0; frame < 6; frame += 1) {
        nextFrame();
      }
      expect(placed(reports)).toHaveLength(1);
      expect(placed(reports)[0]).toMatchObject({ hintId: 'open', rect: { y: 400 } });
      engine.dispose();
    });

    it('waits for stillness again when a held control goes away and comes back later', async () => {
      const { engine, reports } = engineFor({ hints: STORY });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      nextFrame();
      expect(reports.at(-1)).toMatchObject({ type: 'anchor', hintId: null });
      placeAt({ y: 40 });
      document.body.innerHTML = BUTTONS;
      await Promise.resolve();
      nextFrame();
      document.body.innerHTML = '';
      await frame();
      vi.advanceTimersByTime(1500);
      placeAt({ y: 120 });
      document.body.innerHTML = BUTTONS;
      await Promise.resolve();
      nextFrame();
      placeAt({ y: 200 });
      nextFrame();
      expect(placed(reports)).toEqual([]);
      nextFrame();
      expect(placed(reports)).toHaveLength(1);
      expect(placed(reports)[0]).toMatchObject({ hintId: 'open', rect: { y: 200 } });
      engine.dispose();
    });

    describe('while the page animates', () => {
      type SlideParams = {
        readonly target: Element | null;
        readonly iterations: number;
      };

      const slides: Array<SlideParams> = [];

      beforeEach(() => {
        slides.length = 0;
        Object.defineProperty(document, 'getAnimations', {
          configurable: true,
          value: () =>
            slides.map(({ target, iterations }) => ({
              playState: 'running',
              effect: { target, getTiming: () => ({ iterations }) },
            })),
        });
      });

      afterEach(() => {
        Reflect.deleteProperty(document, 'getAnimations');
      });

      const DRAWER = '<aside id="drawer"><button type="button" id="open">Open</button></aside>';

      it('waits for the drawer around the control to finish its slide', () => {
        document.body.innerHTML = DRAWER;
        slides.push({ target: document.querySelector('#drawer'), iterations: 1 });
        const { engine, reports } = engineFor({ hints: STORY });
        placeAt({ y: 200 });
        engine.setTrack({ chapterId: 'test', settledIds: [] });
        for (let frame = 0; frame < 10; frame += 1) {
          nextFrame();
        }
        expect(placed(reports)).toEqual([]);
        slides.length = 0;
        nextFrame();
        nextFrame();
        expect(placed(reports)).toHaveLength(1);
        engine.dispose();
      });

      it('does not wait for an animation outside the control and its parents', () => {
        document.body.innerHTML = `${DRAWER}<span id="elsewhere"></span>`;
        slides.push({ target: document.querySelector('#elsewhere'), iterations: 1 });
        const { engine, reports } = engineFor({ hints: STORY });
        placeAt({ y: 200 });
        engine.setTrack({ chapterId: 'test', settledIds: [] });
        nextFrame();
        nextFrame();
        expect(placed(reports)).toHaveLength(1);
        engine.dispose();
      });

      it('never waits for a looping animation', () => {
        document.body.innerHTML = DRAWER;
        slides.push({ target: document.querySelector('#drawer'), iterations: Infinity });
        const { engine, reports } = engineFor({ hints: STORY });
        placeAt({ y: 200 });
        engine.setTrack({ chapterId: 'test', settledIds: [] });
        nextFrame();
        nextFrame();
        expect(placed(reports)).toHaveLength(1);
        engine.dispose();
      });

      it('shows the hint after a short cap when the slide never ends', () => {
        document.body.innerHTML = DRAWER;
        slides.push({ target: document.querySelector('#drawer'), iterations: 1 });
        const { engine, reports } = engineFor({ hints: STORY });
        placeAt({ y: 200 });
        engine.setTrack({ chapterId: 'test', settledIds: [] });
        vi.advanceTimersByTime(1100);
        expect(placed(reports)).toEqual([]);
        vi.advanceTimersByTime(200);
        expect(placed(reports)).toHaveLength(1);
        engine.dispose();
      });
    });

    it('follows a hint already shown on the very next frame', () => {
      document.body.innerHTML = BUTTONS;
      const { engine, reports } = engineFor({ hints: STORY });
      placeAt({ y: 100 });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      vi.advanceTimersByTime(40);
      expect(placed(reports)).toHaveLength(1);
      placeAt({ y: 260 });
      window.dispatchEvent(new Event('scroll'));
      nextFrame();
      expect(placed(reports)).toHaveLength(2);
      expect(placed(reports).at(-1)).toMatchObject({ hintId: 'open', rect: { y: 260 } });
      engine.dispose();
    });
  });

  describe('placement', () => {
    const probeHint = (overrides: Partial<DemoHint>): DemoHint =>
      step({ id: 'go', doneWhen: () => false, ...overrides });

    const boxed = (): void => {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        const [x = 0, y = 0, width = 0, height = 0] = (this.getAttribute('data-box') ?? '')
          .split(',')
          .map(Number);
        return this.hasAttribute('data-box')
          ? new DOMRect(x, y, width, height)
          : new DOMRect(0, 0, window.innerWidth, window.innerHeight);
      });
    };

    const lastAnchor = (reports: ReadonlyArray<DemoHintReport>) =>
      reports.filter((report) => report.type === 'anchor').at(-1);

    it('reports nothing to light for a hint whose control is not on the page', async () => {
      document.body.innerHTML = '<section data-box="0,0,300,300"></section>';
      boxed();
      const { engine, reports } = engineFor({ hints: [probeHint({})] });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      await frame();
      expect(lastAnchor(reports)).toMatchObject({ hintId: null, rect: null });
      engine.dispose();
    });

    const settled = async (): Promise<void> => {
      for (let count = 0; count < 8; count += 1) {
        await frame();
      }
    };

    it('scrolls a control that is cut by the edge into view once, then leaves the scroll alone', async () => {
      const edge = window.innerHeight - 20;
      document.body.innerHTML = `<button id="go" data-box="100,${edge},40,24"></button>`;
      const scrolled = vi.fn();
      Element.prototype.scrollIntoView = scrolled;
      boxed();
      const { engine } = engineFor({ hints: [probeHint({})] });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      await settled();
      expect(scrolled).toHaveBeenCalledTimes(1);
      expect(scrolled).toHaveBeenCalledWith({ block: 'center', inline: 'nearest' });
      document.body.dispatchEvent(new Event('scroll'));
      await settled();
      expect(scrolled).toHaveBeenCalledTimes(1);
      engine.dispose();
    });

    it('brings the control back when the page moves it away, never when the visitor does', async () => {
      const below = `100,${window.innerHeight + 400},40,24`;
      document.body.innerHTML = `<button id="go" data-box="${below}"></button>`;
      const button = document.querySelector('#go');
      const scrolled = vi.fn(() => button?.setAttribute('data-box', '100,100,40,24'));
      Element.prototype.scrollIntoView = scrolled;
      boxed();
      const { engine, reports } = engineFor({ hints: [probeHint({})] });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      await settled();
      expect(scrolled).toHaveBeenCalledTimes(1);

      button?.setAttribute('data-box', below);
      document.body.dispatchEvent(new Event('scroll'));
      await settled();
      vi.advanceTimersByTime(200);
      expect(scrolled).toHaveBeenCalledTimes(2);

      window.dispatchEvent(new Event('wheel'));
      button?.setAttribute('data-box', below);
      document.body.dispatchEvent(new Event('scroll'));
      await settled();
      expect(scrolled).toHaveBeenCalledTimes(2);
      expect(lastAnchor(reports)).toMatchObject({ hintId: 'go', isOffscreen: true });
      engine.dispose();
    });

    it('lets a page that is still finding its own place finish, then scrolls once more', async () => {
      const below = `100,${window.innerHeight + 400},40,24`;
      document.body.innerHTML = `<button id="go" data-box="${below}"></button>`;
      const button = document.querySelector('#go');
      const scrolled = vi.fn(() => button?.setAttribute('data-box', '100,100,40,24'));
      Element.prototype.scrollIntoView = scrolled;
      boxed();
      let restFrames = 0;
      const holdPlace = (): void => {
        const isInPlace = button?.getAttribute('data-box') === below;
        restFrames = isInPlace ? restFrames + 1 : 0;
        button?.setAttribute('data-box', below);
        if (!isInPlace) {
          document.body.dispatchEvent(new Event('scroll'));
        }
        if (restFrames < 3) {
          window.requestAnimationFrame(holdPlace);
        }
      };
      const { engine, reports } = engineFor({ hints: [probeHint({})] });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      await settled();
      window.requestAnimationFrame(holdPlace);
      for (let count = 0; count < 25; count += 1) {
        await settled();
      }
      expect(scrolled).toHaveBeenCalledTimes(2);
      expect(lastAnchor(reports)).toMatchObject({ hintId: 'go', isOffscreen: false });
      expect(reports.some((report) => report.type === 'anchor' && report.isOffscreen)).toBe(false);
      engine.dispose();
    });

    it('stops scrolling back to a control the page keeps away', async () => {
      const below = `100,${window.innerHeight + 400},40,24`;
      document.body.innerHTML = `<button id="go" data-box="${below}"></button>`;
      const button = document.querySelector('#go');
      const scrolled = vi.fn();
      scrolled.mockImplementationOnce(() => button?.setAttribute('data-box', '100,100,40,24'));
      Element.prototype.scrollIntoView = scrolled;
      boxed();
      const { engine, reports } = engineFor({ hints: [probeHint({})] });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      await settled();
      expect(scrolled).toHaveBeenCalledTimes(1);

      button?.setAttribute('data-box', below);
      document.body.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(1000);
      expect(scrolled.mock.calls.length).toBeGreaterThan(1);

      vi.advanceTimersByTime(1500);
      const tries = scrolled.mock.calls.length;
      vi.advanceTimersByTime(5000);
      expect(scrolled).toHaveBeenCalledTimes(tries);
      expect(lastAnchor(reports)).toMatchObject({ hintId: 'go', rect: null, isOffscreen: true });
      engine.dispose();
    });

    it('scrolls a control below the fold in before offering Show control', async () => {
      document.body.innerHTML = `<button id="go" data-box="100,${window.innerHeight + 400},40,24"></button>`;
      const scrolled = vi.fn();
      Element.prototype.scrollIntoView = scrolled;
      boxed();
      const { engine, reports } = engineFor({ hints: [probeHint({})] });
      engine.setTrack({ chapterId: 'test', settledIds: [] });
      await settled();
      expect(scrolled).toHaveBeenCalledTimes(1);
      expect(lastAnchor(reports)).toMatchObject({ hintId: 'go', rect: null, isOffscreen: true });
      engine.dispose();
    });
  });
});
