// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { usePointerHold } from '../../../../../shared/hooks/usePointerHold';
import { releasePointerHold } from './releasePointerHold';

afterEach(cleanup);

const HeldSection = () => {
  const hold = usePointerHold();
  return (
    <section aria-label="Needs you" data-overview-section="needs-you" {...hold.handlers}>
      {hold.isHeld ? 'held' : 'free'}
    </section>
  );
};

describe('releasePointerHold', () => {
  it('lets go of a section the pointer still sits on', () => {
    render(<HeldSection />);
    fireEvent.pointerEnter(screen.getByRole('region', { name: 'Needs you' }));
    screen.getByText('held');
    act(() => releasePointerHold({ root: document }));
    screen.getByText('free');
  });

  it('does nothing when no section is on screen', () => {
    expect(() => releasePointerHold({ root: document })).not.toThrow();
  });
});
