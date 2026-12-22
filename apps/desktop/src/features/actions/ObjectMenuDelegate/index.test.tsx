// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ObjectMenuContext } from '../components/ObjectMenuProvider/objectMenuContext';
import { ObjectMenuDelegate } from '.';
import type { ObjectTarget } from '../types';

afterEach(cleanup);

type KeyParams = {
  readonly key: string;
};

const targetOf = ({ key }: KeyParams): ObjectTarget | null =>
  key === 'gone'
    ? null
    : { kind: 'item', facts: { name: key, openLabel: 'Open event', onOpen: () => undefined } };

const mount = () => {
  const open = vi.fn();
  render(
    <ObjectMenuContext.Provider value={{ open }}>
      <ObjectMenuDelegate keyAttribute="data-week-block" anchorPrefix="event" targetOf={targetOf}>
        <ul>
          <li data-week-block="standup">
            <button type="button">Standup</button>
          </li>
          <li data-week-block="gone">
            <button type="button">Gone</button>
          </li>
          <li>
            <button type="button">Plain</button>
          </li>
        </ul>
      </ObjectMenuDelegate>
    </ObjectMenuContext.Provider>,
  );
  return open;
};

describe('ObjectMenuDelegate', () => {
  it('opens the menu of the row under the pointer on right click', () => {
    const open = mount();
    const isPrevented = !fireEvent.contextMenu(screen.getByText('Standup'), {
      clientX: 12,
      clientY: 34,
    });
    expect(isPrevented).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0]?.[0]).toMatchObject({
      target: { kind: 'item', facts: { name: 'standup' } },
      point: { x: 12, y: 34 },
      anchorKey: 'event:standup',
    });
  });

  it('opens it from the menu key on a focused row', () => {
    const open = mount();
    fireEvent.keyDown(screen.getByText('Standup'), { key: 'F10', shiftKey: true });
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('leaves a click outside any row and a row whose object is gone alone', () => {
    const open = mount();
    expect(fireEvent.contextMenu(screen.getByText('Plain'))).toBe(true);
    expect(fireEvent.contextMenu(screen.getByText('Gone'))).toBe(true);
    expect(open).not.toHaveBeenCalled();
  });
});
