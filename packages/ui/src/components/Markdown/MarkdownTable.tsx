import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollFade } from '../ScrollFade';

type TableLayout = 'fit' | 'scroll' | 'stack';

const STACK_BELOW_PX = 640;

type LayoutParams = {
  readonly needed: number;
  readonly width: number;
};

const layoutOf = ({ needed, width }: LayoutParams): TableLayout => {
  if (needed <= width) {
    return 'fit';
  }
  return width < STACK_BELOW_PX ? 'stack' : 'scroll';
};

type NeededParams = {
  readonly frame: HTMLElement;
  readonly table: HTMLElement;
};

const neededWidthOf = ({ frame, table }: NeededParams): number => {
  const shown = frame.dataset.layout;
  if (shown !== 'stack') {
    return table.offsetWidth;
  }
  frame.dataset.layout = 'fit';
  const needed = table.offsetWidth;
  frame.dataset.layout = shown;
  return needed;
};

type Props = {
  readonly children: ReactNode;
};

export const MarkdownTable = ({ children }: Props) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const neededRef = useRef(0);
  const [layout, setLayout] = useState<TableLayout>('fit');

  useLayoutEffect(() => {
    const frame = frameRef.current;
    const table = frame?.querySelector('table') ?? null;
    if (frame === null || table === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    let isContentRead = false;
    const measure = () => {
      const width = frame.clientWidth;
      if (width === 0) {
        return;
      }
      if (layout !== 'stack' || !isContentRead) {
        neededRef.current = neededWidthOf({ frame, table });
        isContentRead = true;
      }
      setLayout(layoutOf({ needed: neededRef.current, width }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(table);
    return () => observer.disconnect();
  }, [children, layout]);

  return (
    <div ref={frameRef} data-block="table" data-layout={layout} className="group/table min-w-0">
      <ScrollFade
        orientation="horizontal"
        fadeEdges="end"
        fadeSize="w-4"
        viewportClassName={layout === 'scroll' ? undefined : 'overflow-visible'}
      >
        {children}
      </ScrollFade>
    </div>
  );
};
