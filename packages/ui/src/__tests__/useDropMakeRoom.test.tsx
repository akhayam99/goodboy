// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DropMarks } from '../dropRoom/DropMarks';
import type { DropRoom } from '../dropRoom/DropRoom';
import { dropMeasuredAtRest } from '../dropRoom/dropRoomRest';
import { useDropMakeRoom } from '../dropRoom/useDropMakeRoom';

type HarnessProps = {
  readonly rooms: ReadonlyArray<DropRoom>;
  readonly isInstantRelease: boolean;
  readonly isHandedOff?: boolean;
};

type PairProps = {
  readonly first: ReadonlyArray<DropRoom>;
  readonly second: ReadonlyArray<DropRoom>;
};

const find = ({ id }: { readonly id: string }) =>
  document.querySelector<HTMLElement>(`[data-cell="${id}"]`);

const Harness = ({ rooms, isInstantRelease, isHandedOff = false }: HarnessProps) => {
  useDropMakeRoom({ rooms, find, isInstantRelease, isHandedOff });
  return (
    <div data-cell="a" style={{ left: 0, top: 0, width: 400, height: 300 }}>
      cell
    </div>
  );
};

const ROOM: DropRoom = {
  id: 'a',
  from: { x: 0, y: 0, width: 400, height: 300 },
  to: { x: 200, y: 0, width: 200, height: 300 },
};

afterEach(cleanup);

describe('useDropMakeRoom', () => {
  it('moves and narrows the cell, then puts it back when the room is gone', () => {
    const view = render(<Harness rooms={[ROOM]} isInstantRelease />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
    expect(cell?.style.transform).toBe('translate(200px, 0px)');
    expect(cell?.style.width).toBe('200px');
    expect(cell?.style.height).toBe('300px');
    view.rerender(<Harness rooms={[]} isInstantRelease />);
    expect(cell?.style.transform).toBe('');
    expect(cell?.style.width).toBe('400px');
  });

  it('gives a cell its own place back after one target handed it to another', () => {
    const Pair = ({ first, second }: PairProps) => {
      useDropMakeRoom({ rooms: second, find, isInstantRelease: true, isHandedOff: false });
      useDropMakeRoom({ rooms: first, find, isInstantRelease: true, isHandedOff: false });
      return <div data-cell="a" style={{ width: 400, height: 300 }} />;
    };
    const other = { ...ROOM, to: { x: 90, y: 0, width: 310, height: 300 } };
    const view = render(<Pair first={[ROOM]} second={[]} />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');

    view.rerender(<Pair first={[]} second={[other]} />);
    expect(cell?.style.transform).toBe('translate(90px, 0px)');
    expect(cell?.style.width).toBe('310px');

    view.rerender(<Pair first={[]} second={[]} />);
    expect(cell?.style.transform).toBe('');
    expect(cell?.style.width).toBe('400px');
  });

  it('measures the cell at its resting size, then puts the preview back', () => {
    render(<Harness rooms={[ROOM]} isInstantRelease />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');

    const measured = dropMeasuredAtRest({
      measure: () => ({ width: cell?.style.width, transform: cell?.style.transform }),
    });

    expect(measured).toEqual({ width: '400px', transform: '' });
    expect(cell?.style.width).toBe('200px');
    expect(cell?.style.transform).toBe('translate(200px, 0px)');
  });

  it('leaves a released cell alone when it measures', () => {
    const view = render(<Harness rooms={[ROOM]} isInstantRelease />);
    view.rerender(<Harness rooms={[]} isInstantRelease />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
    if (cell !== null) {
      cell.style.width = '320px';
    }

    const measured = dropMeasuredAtRest({ measure: () => cell?.style.width });

    expect(measured).toBe('320px');
  });

  it('puts a fractional width back, as the browser rounds what it stores', () => {
    const third = { ...ROOM, to: { x: 200, y: 0, width: 1424 / 3, height: 300 } };
    const view = render(<Harness rooms={[third]} isInstantRelease />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
    if (cell !== null) {
      cell.style.width = '474.667px';
    }
    view.rerender(<Harness rooms={[]} isInstantRelease />);
    expect(cell?.style.width).toBe('400px');
  });

  it('puts the cell back when it unmounts mid drag', () => {
    const view = render(<Harness rooms={[ROOM]} isInstantRelease />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
    view.unmount();
    expect(cell?.style.transform).toBe('');
    expect(cell?.style.width).toBe('400px');
  });

  it('follows the pointer to another side without a restore in between', () => {
    const view = render(<Harness rooms={[ROOM]} isInstantRelease />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
    view.rerender(
      <Harness
        rooms={[{ ...ROOM, to: { x: 0, y: 150, width: 400, height: 150 } }]}
        isInstantRelease
      />,
    );
    expect(cell?.style.transform).toBe('translate(0px, 150px)');
    expect(cell?.style.height).toBe('150px');
  });

  it('keeps a size that the layout changed while the room was open', () => {
    const view = render(<Harness rooms={[ROOM]} isInstantRelease />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
    if (cell !== null) {
      cell.style.width = '250px';
    }
    view.rerender(<Harness rooms={[]} isInstantRelease />);
    expect(cell?.style.width).toBe('250px');
  });

  it('keeps the size the layout committed on a drop, even when it equals the preview', () => {
    const view = render(<Harness rooms={[ROOM]} isInstantRelease isHandedOff />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
    view.rerender(<Harness rooms={[]} isInstantRelease isHandedOff />);
    expect(cell?.style.transform).toBe('');
    expect(cell?.style.width).toBe('200px');
  });

  it('puts the old size back when the drag is cancelled', () => {
    const view = render(<Harness rooms={[ROOM]} isInstantRelease={false} />);
    const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
    view.rerender(<Harness rooms={[]} isInstantRelease={false} />);
    expect(cell?.style.width).toBe('400px');
  });
});

describe('DropMarks', () => {
  const RECT = { x: 10, y: 20, width: 3, height: 100 };

  it('draws a quiet edge bar 2 px thick, centred in its box, with no words', () => {
    const view = render(
      <DropMarks marks={[{ kind: 'edge', id: 'a', side: 'right', rect: RECT }]} armedId={null} />,
    );
    const bar = view.container.querySelector<HTMLElement>('[data-drop-mark="edge"]');
    expect(bar?.className).toContain('drop-edge');
    expect(bar?.className).not.toContain('drop-edge-armed');
    expect(bar?.style.width).toBe('2px');
    expect(bar?.style.left).toBe('10.5px');
    expect(bar?.textContent).toBe('');
  });

  it('arms the bar to 3 px in primary without moving it', () => {
    const view = render(
      <DropMarks marks={[{ kind: 'edge', id: 'a', side: 'right', rect: RECT }]} armedId="a" />,
    );
    const bar = view.container.querySelector<HTMLElement>('[data-drop-mark="edge"]');
    expect(bar?.className).toContain('drop-edge-armed');
    expect(bar?.style.width).toBe('3px');
    expect(bar?.style.left).toBe('10px');
  });

  it('draws the landing at the exact rect and the replace landing 4 px inside', () => {
    const rect = { x: 0, y: 0, width: 200, height: 100 };
    const view = render(
      <DropMarks
        marks={[
          { kind: 'landing', id: 'l', rect },
          { kind: 'replace', id: 'r', rect },
        ]}
        armedId={null}
      />,
    );
    const landing = view.container.querySelector<HTMLElement>('[data-drop-mark="landing"]');
    const replace = view.container.querySelector<HTMLElement>('[data-drop-mark="replace"]');
    expect(landing?.className).toContain('drop-landing');
    expect(landing?.style.width).toBe('200px');
    expect(replace?.style.left).toBe('4px');
    expect(replace?.style.width).toBe('192px');
  });

  it('draws the insert line 2 by 24 and washes the head', () => {
    const view = render(
      <DropMarks
        marks={[
          {
            kind: 'insert',
            id: 'i',
            rect: { x: 50, y: 0, width: 2, height: 40 },
            wash: { x: 0, y: 0, width: 300, height: 40 },
          },
        ]}
        armedId="i"
      />,
    );
    const line = view.container.querySelector<HTMLElement>('[data-drop-mark="insert"]');
    expect(line?.className).toContain('drop-insert');
    expect(line?.style.height).toBe('24px');
    expect(line?.style.top).toBe('8px');
    expect(view.container.querySelector('[data-drop-mark="wash"]')).not.toBeNull();
  });
});
