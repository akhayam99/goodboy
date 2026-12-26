// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import type { RetryMountReadParams } from '../../../../shared/lib/mountReadOf';
import { NextSection } from './NextSection';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT = brandId<MountId>({ value: 'mount-payments-api' });
const NO_FAILED: ReadonlySet<MountId> = new Set();

type ViewParams = {
  readonly isReading: boolean;
  readonly failedMountIds?: ReadonlySet<MountId>;
  readonly onRetryRead?: (params: RetryMountReadParams) => void;
};

const view = ({ isReading, failedMountIds = NO_FAILED, onRetryRead = vi.fn() }: ViewParams) =>
  render(
    <NextSection
      sessionId={SESSION}
      cards={[]}
      actionsFor={() => {
        throw new Error('no card to act on');
      }}
      hasFilledMove={false}
      isReading={isReading}
      failedMountIds={failedMountIds}
      onRetryRead={onRetryRead}
      hold={{
        isHeld: false,
        handlers: {
          ref: () => undefined,
          onPointerEnter: () => undefined,
          onPointerLeave: () => undefined,
          onPointerDown: () => undefined,
        },
      }}
    />,
  );

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
});

describe('Next while the branch facts are read', () => {
  it('holds the place with a skeleton while a read is in flight', () => {
    view({ isReading: true });

    screen.getByRole('status', { name: 'Reading the branches' });
    expect(screen.queryByText('Push the branch')).toBeNull();
  });

  it('draws nothing once the read is done and there is nothing to offer', () => {
    const { container } = view({ isReading: false });

    expect(container.querySelector('[data-overview-section="next"]')).toBeNull();
  });

  it('offers one retry row for a failed read and no skeleton', () => {
    view({ isReading: false, failedMountIds: new Set([MOUNT]) });

    screen.getByText(/Couldn't read the pull request state/);
    screen.getByRole('button', { name: 'Read the branch again' });
    expect(screen.queryByRole('status', { name: 'Reading the branches' })).toBeNull();
  });

  it('retries the read for that mount when the row is used', () => {
    const onRetryRead = vi.fn();
    view({ isReading: false, failedMountIds: new Set([MOUNT]), onRetryRead });

    fireEvent.click(screen.getByRole('button', { name: 'Read the branch again' }));

    expect(onRetryRead).toHaveBeenCalledWith({ mountId: MOUNT });
  });
});
