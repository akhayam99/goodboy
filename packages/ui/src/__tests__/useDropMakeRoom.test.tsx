// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DropSlot } from '../dropRoom/DropSlot';
import type { DropRoom } from '../dropRoom/dropRoomOf';
import { useDropMakeRoom } from '../dropRoom/useDropMakeRoom';

type HarnessProps = {
  readonly rooms: ReadonlyArray<DropRoom>;
  readonly isInstantRelease: boolean;
  readonly isHandedOff?: boolean;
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

describe('DropSlot', () => {
  it('shows an arrow and the short label at its rect', () => {
    const view = render(<DropSlot rect={{ x: 10, y: 20, width: 120, height: 56 }} side="right" />);
    const slot = view.container.querySelector<HTMLElement>('[data-drop-slot="right"]');
    expect(slot?.textContent).toBe('Right');
    expect(slot?.style.left).toBe('10px');
    expect(slot?.style.width).toBe('120px');
    expect(slot?.querySelector('svg')).not.toBeNull();
  });

  it('says Swap with no side', () => {
    const view = render(<DropSlot rect={{ x: 0, y: 0, width: 120, height: 56 }} side={null} />);
    expect(view.container.querySelector('[data-drop-slot="swap"]')?.textContent).toBe('Swap');
  });
});
