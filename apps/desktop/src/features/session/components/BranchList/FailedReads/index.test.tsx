// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type MountId } from '@goodboy/types';
import { FailedReads } from '.';

const PAYMENTS = brandId<MountId>({ value: 'mount-payments-api' });
const LEDGER = brandId<MountId>({ value: 'mount-ledger-core' });
const NONE: ReadonlySet<MountId> = new Set();
const NAMES_BY_ID = new Map<string, string>([
  [PAYMENTS, 'hl/fix-duplicate-credit'],
  [LEDGER, 'hl/event-id-backfill'],
]);

afterEach(cleanup);

describe('FailedReads', () => {
  it('draws nothing while every branch is read', () => {
    const { container } = render(
      <FailedReads
        failedMountIds={NONE}
        retryingMountIds={NONE}
        branchByMountId={NAMES_BY_ID}
        onRetry={vi.fn()}
      />,
    );

    expect(container.textContent).toBe('');
  });

  it('names the one branch it could not read', () => {
    render(
      <FailedReads
        failedMountIds={new Set([PAYMENTS])}
        retryingMountIds={NONE}
        branchByMountId={NAMES_BY_ID}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('status').textContent).toContain(
      "Couldn't read the pull request state of hl/fix-duplicate-credit",
    );
  });

  it('is one line with one Retry for all of them', () => {
    const onRetry = vi.fn();
    render(
      <FailedReads
        failedMountIds={new Set([PAYMENTS, LEDGER])}
        retryingMountIds={NONE}
        branchByMountId={NAMES_BY_ID}
        onRetry={onRetry}
      />,
    );

    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toContain('2 branches');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(onRetry.mock.calls).toEqual([[{ mountId: PAYMENTS }], [{ mountId: LEDGER }]]);
  });

  it('stays, busy, while the branches are read again, so the list does not jump', () => {
    render(
      <FailedReads
        failedMountIds={NONE}
        retryingMountIds={new Set([PAYMENTS, LEDGER])}
        branchByMountId={NAMES_BY_ID}
        onRetry={vi.fn()}
      />,
    );

    expect(screen.getByRole('status').textContent).toContain('2 branches');
    expect(screen.getByRole('button', { name: 'Retry' }).getAttribute('aria-busy')).toBe('true');
  });
});
