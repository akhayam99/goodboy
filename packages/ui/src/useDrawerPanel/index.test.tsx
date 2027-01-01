// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useDrawerPanel } from './index';

type Props = {
  readonly isOpen: boolean;
  readonly layoutMode: 'push' | 'overlay';
  readonly isHandedOver?: boolean;
};

const Panel = ({ isOpen, layoutMode, isHandedOver = false }: Props) => {
  const { cardRef } = useDrawerPanel({ isOpen, layoutMode, isHandedOver, isParked: false });
  return (
    <>
      <button type="button">Team</button>
      <div ref={cardRef}>
        <button type="button">Reload page</button>
      </div>
    </>
  );
};

const focusPlace = (): HTMLElement => {
  const place = screen.getByRole('button', { name: 'Team' });
  place.focus();
  return place;
};

describe('the focus of a panel over the page', () => {
  afterEach(cleanup);

  it('goes into a panel that a person opens', () => {
    const { rerender } = render(<Panel isOpen={false} layoutMode="overlay" />);
    focusPlace();
    rerender(<Panel isOpen layoutMode="overlay" />);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reload page' }));
  });

  it('stays where it is when the panel came with the page and its width is known later', () => {
    const { rerender } = render(<Panel isOpen layoutMode="push" isHandedOver />);
    const place = focusPlace();
    rerender(<Panel isOpen layoutMode="push" />);
    rerender(<Panel isOpen layoutMode="overlay" />);

    expect(document.activeElement).toBe(place);
  });

  it('goes in again once that panel was closed and a person opens it', () => {
    const { rerender } = render(<Panel isOpen layoutMode="push" isHandedOver />);
    rerender(<Panel isOpen={false} layoutMode="push" />);
    focusPlace();
    rerender(<Panel isOpen layoutMode="overlay" />);

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reload page' }));
  });
});
