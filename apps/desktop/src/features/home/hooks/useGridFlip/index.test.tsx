// @vitest-environment happy-dom
import { useRef } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGridFlip } from './index';

const animate = vi.fn(() => ({ addEventListener: () => undefined }));

type Props = {
  readonly top: number;
  readonly isEnabled: boolean;
};

const Grid = ({ top, isEnabled }: Props) => {
  const gridRef = useRef<HTMLDivElement>(null);
  useGridFlip({ gridRef, skipId: null, isEnabled });
  return (
    <div ref={gridRef}>
      <div data-home-cell="nextUp" data-top={top} />
    </div>
  );
};

beforeEach(() => {
  animate.mockClear();
  animate.mockReturnValue({ addEventListener: () => undefined });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 400, 100));
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get(this: HTMLElement) {
      return Number(this.dataset.top ?? 0);
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
  Object.defineProperty(HTMLElement.prototype, 'getAnimations', {
    configurable: true,
    value: () => [],
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'offsetTop');
  Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  Reflect.deleteProperty(HTMLElement.prototype, 'getAnimations');
});

describe('useGridFlip', () => {
  it('never moves a card on a plain Home, where a late list would hold it over the next one', () => {
    const { rerender } = render(<Grid top={0} isEnabled={false} />);
    rerender(<Grid top={120} isEnabled={false} />);

    expect(animate).not.toHaveBeenCalled();
  });

  it('slides a card to its new place while you customize', () => {
    const { rerender } = render(<Grid top={0} isEnabled />);
    rerender(<Grid top={120} isEnabled />);

    expect(animate).toHaveBeenCalledTimes(1);
  });
});
