// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { placeInView } from './placeInView';

type StageParams = {
  readonly threadTop: number;
  readonly viewportHeight: number;
  readonly headerHeight: number;
};

type Stage = {
  readonly viewport: HTMLElement;
  readonly section: HTMLElement;
  readonly thread: HTMLElement;
};

type RectParams = {
  readonly top: number;
  readonly height: number;
};

const VIEWPORT_TOP = 100;
const CONTENT_HEIGHT = 4_000;

const rectOf = ({ top, height }: RectParams): DOMRect => new DOMRect(0, top, 0, height);

const stage = ({ threadTop, viewportHeight, headerHeight }: StageParams): Stage => {
  const viewport = document.createElement('div');
  viewport.style.overflowY = 'auto';
  Object.defineProperty(viewport, 'clientHeight', { value: viewportHeight });
  Object.defineProperty(viewport, 'scrollHeight', { value: CONTENT_HEIGHT });
  viewport.getBoundingClientRect = () => rectOf({ top: VIEWPORT_TOP, height: viewportHeight });
  const section = document.createElement('section');
  const header = document.createElement('div');
  header.setAttribute('data-slot', 'diff-file-header');
  header.getBoundingClientRect = () => rectOf({ top: VIEWPORT_TOP, height: headerHeight });
  const thread = document.createElement('article');
  thread.getBoundingClientRect = () => rectOf({ top: VIEWPORT_TOP + threadTop, height: 240 });
  section.append(header, thread);
  viewport.append(section);
  document.body.append(viewport);
  return { viewport, section, thread };
};

afterEach(() => {
  document.body.replaceChildren();
});

describe('placeInView', () => {
  it('brings the first line of a comment into the top third, below the file header', () => {
    const { viewport, section, thread } = stage({
      threadTop: 900,
      viewportHeight: 800,
      headerHeight: 36,
    });
    viewport.scrollTop = 50;

    expect(placeInView({ element: thread, section })).toBe(true);

    const landed = 900 - (viewport.scrollTop - 50);
    expect(viewport.scrollTop).toBe(750);
    expect(landed).toBeLessThan(800 / 3);
    expect(landed).toBeGreaterThan(36);
  });

  it('never puts the comment under the sticky header of a short pane', () => {
    const { viewport, section, thread } = stage({
      threadTop: 300,
      viewportHeight: 120,
      headerHeight: 36,
    });

    placeInView({ element: thread, section });

    expect(viewport.scrollTop).toBe(300 - 44);
  });

  it('leaves the scroll alone once the comment sits in place', () => {
    const { viewport, section, thread } = stage({
      threadTop: 200,
      viewportHeight: 800,
      headerHeight: 36,
    });
    viewport.scrollTop = 400;

    expect(placeInView({ element: thread, section })).toBe(false);
    expect(viewport.scrollTop).toBe(400);
  });

  it('scrolls the pane, not the sideways scroller of the code around the comment', () => {
    const { viewport, section, thread } = stage({
      threadTop: 900,
      viewportHeight: 800,
      headerHeight: 36,
    });
    const code = document.createElement('div');
    code.style.overflowX = 'hidden';
    code.style.overflowY = 'auto';
    Object.defineProperty(code, 'clientHeight', { value: 1_462 });
    Object.defineProperty(code, 'scrollHeight', { value: 1_462 });
    section.append(code);
    code.append(thread);

    expect(placeInView({ element: thread, section })).toBe(true);
    expect(viewport.scrollTop).toBe(700);
    expect(code.scrollTop).toBe(0);
  });

  it('asks the nearest scroller for the top of the comment when it finds no scroll parent', () => {
    const thread = document.createElement('article');
    const scrollIntoView = vi.fn();
    thread.scrollIntoView = scrollIntoView;
    document.body.append(thread);

    expect(placeInView({ element: thread, section: null })).toBe(false);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  });
});
