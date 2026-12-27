// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StillPress } from '.';

const onAllow = vi.fn();
let top = 100;
let seen = 100;
let width = 80;

beforeEach(() => {
  top = 100;
  seen = 100;
  width = 80;
  onAllow.mockClear();
  vi.useFakeTimers();
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(20, top, width, 28),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const draw = () => {
  render(
    <StillPress>
      <button type="button" onClick={onAllow}>
        Allow
      </button>
      <input aria-label="Reason" />
    </StillPress>,
  );
  return screen.getByRole('button', { name: 'Allow' });
};

type WaitParams = {
  readonly ms: number;
};

const wait = ({ ms }: WaitParams): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

type PressParams = {
  readonly element: HTMLElement;
  readonly x?: number;
};

const press = ({ element, x = 60 }: PressParams): void => {
  fireEvent.pointerDown(element, { clientX: x, clientY: seen + 14 });
  fireEvent.click(element, { detail: 1 });
};

type MoveParams = {
  readonly to: number;
};

const move = ({ to }: MoveParams): void => {
  top = to;
  seen = to;
  document.dispatchEvent(new Event('scroll'));
};

describe('StillPress', () => {
  it('takes a press on a control that has kept its place', () => {
    const element = draw();
    wait({ ms: 400 });
    press({ element });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('refuses a press on a control that has just moved, shows it, and takes the next one', () => {
    const element = draw();
    wait({ ms: 1000 });
    move({ to: 148 });
    wait({ ms: 100 });
    press({ element });
    expect(onAllow).not.toHaveBeenCalled();
    expect(element.closest('[data-press-refused]')).not.toBeNull();

    wait({ ms: 300 });
    expect(element.closest('[data-press-refused]')).toBeNull();
    press({ element });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('refuses a press on a control that was not there a moment before', () => {
    const element = draw();
    wait({ ms: 50 });
    press({ element });
    expect(onAllow).not.toHaveBeenCalled();
  });

  it('goes by the painted place when the page changes right before the press', () => {
    const element = draw();
    wait({ ms: 1000 });
    top = 124;
    press({ element });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('does not take a place seen only once for a move', () => {
    const element = draw();
    wait({ ms: 1000 });
    top = 124;
    document.dispatchEvent(new Event('scroll'));
    wait({ ms: 17 });
    top = 100;
    wait({ ms: 50 });
    press({ element });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('refuses a press that lands on a control painted somewhere else', () => {
    const element = draw();
    wait({ ms: 1000 });
    top = 148;
    seen = 148;
    press({ element });
    expect(onAllow).not.toHaveBeenCalled();
  });

  it('takes a second try on the same control while the page keeps moving', () => {
    const element = draw();
    wait({ ms: 1000 });
    move({ to: 124 });
    wait({ ms: 100 });
    press({ element });
    expect(onAllow).not.toHaveBeenCalled();

    wait({ ms: 250 });
    move({ to: 148 });
    wait({ ms: 100 });
    press({ element });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('does not take the second half of a double click for a second try', () => {
    const element = draw();
    wait({ ms: 1000 });
    move({ to: 148 });
    wait({ ms: 50 });
    press({ element });
    wait({ ms: 120 });
    press({ element });
    expect(onAllow).not.toHaveBeenCalled();
  });

  it('takes a press on the edge a flush control draws outside its box', () => {
    const element = draw();
    wait({ ms: 1000 });
    press({ element, x: 14 });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('refuses the edge right after a move and in the frame of the move', () => {
    const element = draw();
    wait({ ms: 1000 });
    move({ to: 148 });
    press({ element, x: 14 });
    wait({ ms: 100 });
    press({ element, x: 14 });
    expect(onAllow).not.toHaveBeenCalled();
  });

  it('refuses a press where the control has only just grown', () => {
    const element = draw();
    wait({ ms: 1000 });
    width = 200;
    press({ element, x: 180 });
    expect(onAllow).not.toHaveBeenCalled();
  });

  it('waits before it takes a press where the control has grown, once it was seen to grow', () => {
    const element = draw();
    wait({ ms: 1000 });
    width = 200;
    document.dispatchEvent(new Event('scroll'));
    wait({ ms: 100 });
    press({ element, x: 180 });
    expect(onAllow).not.toHaveBeenCalled();
    press({ element, x: 60 });
    expect(onAllow).toHaveBeenCalledTimes(1);

    wait({ ms: 250 });
    press({ element, x: 180 });
    expect(onAllow).toHaveBeenCalledTimes(2);
  });

  it('takes the third of three fast presses while the page keeps moving', () => {
    const element = draw();
    wait({ ms: 1000 });
    const step = () => {
      move({ to: top + 6 });
      wait({ ms: 100 });
    };
    step();
    press({ element });
    step();
    step();
    press({ element });
    expect(onAllow).not.toHaveBeenCalled();
    step();
    step();
    press({ element });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('starts over when the last refusal is more than three seconds old', () => {
    const element = draw();
    wait({ ms: 1000 });
    move({ to: 148 });
    wait({ ms: 50 });
    press({ element });
    wait({ ms: 3100 });
    move({ to: 196 });
    wait({ ms: 50 });
    press({ element });
    expect(onAllow).not.toHaveBeenCalled();
  });

  it('lets a few pixels pass', () => {
    const element = draw();
    wait({ ms: 1000 });
    move({ to: 103 });
    press({ element });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('leaves the keyboard alone, right after a move and after a refused press', () => {
    const element = draw();
    wait({ ms: 1000 });
    move({ to: 148 });
    fireEvent.pointerDown(element);
    fireEvent.click(element, { detail: 0 });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });

  it('takes a press right after the person scrolled there', () => {
    const element = draw();
    wait({ ms: 1000 });
    document.dispatchEvent(new Event('wheel'));
    move({ to: 40 });
    wait({ ms: 50 });
    press({ element });
    expect(onAllow).toHaveBeenCalledTimes(1);
  });
});
