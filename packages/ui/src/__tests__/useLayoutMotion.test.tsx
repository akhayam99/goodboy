// @vitest-environment happy-dom
import { useRef } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LayoutFrame } from '../layoutMotion/LayoutFrame';
import { useLayoutMotion } from '../layoutMotion/useLayoutMotion';
import { SPLIT_DRAG_ATTRIBUTE } from '../splitDragAttribute';

type Box = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

type FramesParams = {
  readonly root: HTMLElement;
};

type HarnessProps = {
  readonly box: Box;
};

const NARROW: Box = { left: 0, top: 0, width: 400, height: 300 };
const WIDE: Box = { left: 200, top: 0, width: 600, height: 300 };

const framesOf = ({ root }: FramesParams): ReadonlyArray<LayoutFrame> =>
  Array.from(root.querySelectorAll<HTMLElement>('[data-frame]')).map((element) => ({
    id: element.dataset.frame ?? '',
    element,
    anchor: root,
    isAnchoredRight: false,
    isAnchoredBottom: false,
    isTrack: false,
    isFlex: false,
  }));

const dataOf = ({ box }: HarnessProps) => ({
  'data-left': box.left,
  'data-top': box.top,
  'data-wide': box.width,
  'data-tall': box.height,
});

const Harness = ({ box }: HarnessProps) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  useLayoutMotion({ signature: JSON.stringify(box), rootRef, framesOf });
  return (
    <div ref={rootRef} data-left="0" data-top="0" data-wide="1000" data-tall="600">
      <div data-frame="pane" {...dataOf({ box })} />
      <div data-pane-body="" style={{ width: '10px' }} {...dataOf({ box })} />
    </div>
  );
};

const mockMedia = ({ isReduced }: { readonly isReduced: boolean }): void => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: isReduced && query.includes('reduce'), media: query }),
  });
};

const writes = async (run: () => void): Promise<ReadonlyArray<string>> => {
  const element = document.querySelector<HTMLElement>('[data-frame="pane"]');
  const seen: string[] = [];
  const observer = new MutationObserver((records) => {
    records.forEach((record) => seen.push(record.oldValue ?? ''));
  });
  if (element !== null) {
    observer.observe(element, {
      attributes: true,
      attributeFilter: ['style'],
      attributeOldValue: true,
    });
  }
  run();
  await Promise.resolve();
  observer.disconnect();
  return seen;
};

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const box: Box = {
      left: Number(this.dataset.left ?? 0),
      top: Number(this.dataset.top ?? 0),
      width: Number(this.dataset.wide ?? 0),
      height: Number(this.dataset.tall ?? 0),
    };
    return {
      x: box.left,
      y: box.top,
      left: box.left,
      top: box.top,
      right: box.left + box.width,
      bottom: box.top + box.height,
      width: box.width,
      height: box.height,
      toJSON: () => ({}),
    };
  });
  mockMedia({ isReduced: false });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
});

describe('useLayoutMotion', () => {
  it('starts a frame at its old box, moves it to the new one, then clears the motion', async () => {
    vi.useFakeTimers();
    const view = render(<Harness box={NARROW} />);
    const pane = document.querySelector<HTMLElement>('[data-frame="pane"]');

    const seen = await writes(() => view.rerender(<Harness box={WIDE} />));

    expect(seen.some((style) => style.includes('translate(-200px, 0px)'))).toBe(true);
    expect(seen.some((style) => style.includes('width: 400px'))).toBe(true);
    expect(pane?.style.width).toBe('600px');
    expect(pane?.style.transition).toContain('var(--duration-base)');
    expect(pane?.style.transform).toBe('');

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(pane?.style.transition).toBe('');
    expect(pane?.style.width).toBe('');
  });

  it('holds the bodies at their final size while the frames move, then frees them', () => {
    vi.useFakeTimers();
    const view = render(<Harness box={NARROW} />);
    const body = document.querySelector<HTMLElement>('[data-pane-body]');

    view.rerender(<Harness box={WIDE} />);

    expect(body?.style.width).toBe('600px');

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(body?.style.width).toBe('10px');
  });

  it('sets no transition and pins nothing under reduced motion', () => {
    mockMedia({ isReduced: true });
    const view = render(<Harness box={NARROW} />);
    const pane = document.querySelector<HTMLElement>('[data-frame="pane"]');
    const body = document.querySelector<HTMLElement>('[data-pane-body]');

    view.rerender(<Harness box={WIDE} />);

    expect(pane?.style.transition).toBe('');
    expect(pane?.style.width).toBe('');
    expect(body?.style.width).toBe('10px');
  });

  it('leaves a handle drag alone', () => {
    document.body.setAttribute(SPLIT_DRAG_ATTRIBUTE, 'x');
    const view = render(<Harness box={NARROW} />);
    const pane = document.querySelector<HTMLElement>('[data-frame="pane"]');

    view.rerender(<Harness box={WIDE} />);

    expect(pane?.style.transition).toBe('');
  });

  it('plays nothing when the signature stays', () => {
    const view = render(<Harness box={NARROW} />);
    const pane = document.querySelector<HTMLElement>('[data-frame="pane"]');

    view.rerender(<Harness box={NARROW} />);

    expect(pane?.style.transition).toBe('');
  });
});
