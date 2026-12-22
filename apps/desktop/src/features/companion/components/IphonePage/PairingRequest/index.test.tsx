import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PairingRequest } from './index';

afterEach(cleanup);

const PENDING = {
  id: 'pairing-1',
  name: 'Northwind iPhone',
  code: '4821',
  askedAt: '2026-11-27T10:00:00Z',
};

describe('PairingRequest', () => {
  it('marks only the pressed button busy and leaves the other disabled-looking but not busy', async () => {
    let finish: () => void = () => undefined;
    const onDecide = vi.fn(
      () =>
        new Promise<void>((done) => {
          finish = done;
        }),
    );
    render(<PairingRequest pending={PENDING} isBusy={false} onDecide={onDecide} />);

    fireEvent.click(screen.getByRole('button', { name: 'Allow' }));

    expect(screen.getByRole('button', { name: 'Allow' }).getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('button', { name: 'Deny' }).getAttribute('aria-busy')).toBeNull();

    await act(async () => {
      finish();
    });
    expect(screen.getByRole('button', { name: 'Allow' }).getAttribute('aria-busy')).toBeNull();
  });
});
