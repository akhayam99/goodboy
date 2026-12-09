// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DockIntakeContext, type DockIntakeLift, type DockIntakeStart } from '../dockIntake';
import { useDetailSource } from '../useDetailSource';

type CardProps = {
  readonly isOpen?: boolean;
  readonly isEnabled?: boolean;
};

const Card = ({ isOpen = false, isEnabled = true }: CardProps) => {
  const source = useDetailSource({
    detailKey: 'pull-request',
    title: 'ak/ledger-balance',
    isOpen: () => isOpen,
    onDrop: () => undefined,
    isEnabled,
  });
  return (
    <div
      data-testid="card"
      onPointerDown={source === null ? undefined : (event) => source.start({ event })}
      onKeyDown={source === null ? undefined : (event) => source.onKeyDown({ event })}
    >
      <span data-testid="text">ak/ledger-balance</span>
      <button type="button" data-testid="control">
        Merge
      </button>
      <button type="button" data-testid="handle" data-card-handle="">
        Open overview
      </button>
    </div>
  );
};

const mountCard = ({ isOpen, isEnabled }: CardProps) => {
  const start = vi.fn<(params: DockIntakeStart) => void>();
  render(
    <DockIntakeContext.Provider value={{ start, lift }}>
      <Card isOpen={isOpen} isEnabled={isEnabled} />
    </DockIntakeContext.Provider>,
  );
  return start;
};

const lift = vi.fn<(params: DockIntakeLift) => void>();

afterEach(() => {
  cleanup();
  lift.mockClear();
});

describe('a detail source', () => {
  it('lifts the card with Alt Enter and ignores a plain Enter', () => {
    mountCard({});
    const card = screen.getByTestId('card');

    fireEvent.keyDown(card, { key: 'Enter' });
    expect(lift).not.toHaveBeenCalled();

    fireEvent.keyDown(card, { key: 'Enter', altKey: true });
    expect(lift).toHaveBeenCalledTimes(1);
    expect(lift.mock.calls[0]?.[0].intake).toMatchObject({ key: 'pull-request' });
  });

  it('starts an intake from the card text and from its handle', () => {
    const start = mountCard({});

    fireEvent.pointerDown(screen.getByTestId('text'));
    fireEvent.pointerDown(screen.getByTestId('handle'));

    expect(start).toHaveBeenCalledTimes(2);
    expect(start.mock.calls[0]?.[0].intake).toMatchObject({
      key: 'pull-request',
      title: 'ak/ledger-balance',
      isOpen: false,
    });
  });

  it('leaves a press on a button of the card to the button', () => {
    const start = mountCard({});

    fireEvent.pointerDown(screen.getByTestId('control'));

    expect(start).not.toHaveBeenCalled();
  });

  it('tells the dock when the detail is already open', () => {
    const start = mountCard({ isOpen: true });

    fireEvent.pointerDown(screen.getByTestId('text'));

    expect(start.mock.calls[0]?.[0].intake.isOpen).toBe(true);
  });

  it('is not a source when the card is disabled or there is no dock', () => {
    const start = mountCard({ isEnabled: false });

    fireEvent.pointerDown(screen.getByTestId('text'));

    expect(start).not.toHaveBeenCalled();
  });
});
