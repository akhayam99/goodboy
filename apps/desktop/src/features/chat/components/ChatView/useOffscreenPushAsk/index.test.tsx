// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { useOffscreenPushAsk } from '.';

type Report = (params: { readonly isIntersecting: boolean; readonly top: number }) => void;

const rectAt = ({ top }: { readonly top: number }): DOMRectReadOnly =>
  DOMRectReadOnly.fromRect({ x: 0, y: top, width: 10, height: 10 });

const installObserver = (): { readonly report: Report; readonly observed: () => Element[] } => {
  const targets: Element[] = [];
  let live: FakeObserver | null = null;
  class FakeObserver implements IntersectionObserver {
    readonly root = null;
    readonly rootMargin = '0px';
    readonly thresholds = [0];
    readonly callback: IntersectionObserverCallback;
    constructor(callback: IntersectionObserverCallback) {
      this.callback = callback;
      live = this;
    }
    observe(target: Element) {
      targets.push(target);
    }
    unobserve(target: Element) {
      targets.splice(targets.indexOf(target), 1);
    }
    disconnect() {
      targets.length = 0;
    }
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  const report: Report = ({ isIntersecting, top }) => {
    const target = targets[0];
    const observer = live;
    if (target === undefined || observer === null) {
      return;
    }
    const entry = {
      target,
      isIntersecting,
      boundingClientRect: rectAt({ top }),
      rootBounds: rectAt({ top: 100 }),
      intersectionRect: rectAt({ top }),
      intersectionRatio: isIntersecting ? 1 : 0,
      time: 0,
    } satisfies IntersectionObserverEntry;
    act(() => observer.callback([entry], observer));
  };
  return { report, observed: () => [...targets] };
};

type ProbeProps = {
  readonly isForce: boolean;
};

const Probe = ({ isForce }: ProbeProps) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const ask = useOffscreenPushAsk({ scrollerRef });
  return (
    <>
      <div ref={scrollerRef}>
        <div data-push-ask={isForce ? 'force' : 'push'} />
      </div>
      <output>
        {ask === null
          ? 'none'
          : `${ask.isForce ? 'force' : 'push'} ${ask.isAbove ? 'above' : 'below'}`}
      </output>
    </>
  );
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useOffscreenPushAsk', () => {
  it('shows a force push that scrolled out above, and hides it once it is back in view', () => {
    const observer = installObserver();
    render(<Probe isForce />);

    observer.report({ isIntersecting: false, top: 20 });
    screen.getByText('force above');

    observer.report({ isIntersecting: true, top: 300 });
    screen.getByText('none');
  });

  it('says a plain push waits below the view', () => {
    const observer = installObserver();
    render(<Probe isForce={false} />);

    observer.report({ isIntersecting: false, top: 900 });
    screen.getByText('push below');
  });

  it('watches only the push inside its own transcript, never one from another Lead', () => {
    const observer = installObserver();
    const other = document.createElement('div');
    other.setAttribute('data-push-ask', 'force');
    document.body.append(other);
    render(<Probe isForce />);

    expect(observer.observed()).toHaveLength(1);
    expect(observer.observed()[0]).not.toBe(other);
    other.remove();
  });
});
