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

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { IDLE_HOLD } from '../../testing/idleHold';
import { NextSection } from './NextSection';

type ViewParams = {
  readonly isReading: boolean;
};

const view = ({ isReading }: ViewParams) =>
  render(
    <NextSection
      session={aSession()}
      slots={[]}
      mode="free"
      noticesView={null}
      goalOffer={null}
      actionsFor={() => {
        throw new Error('no card to act on');
      }}
      hasFilledMove={false}
      isReading={isReading}
      hold={IDLE_HOLD}
    />,
  );

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('Next while the branches are read', () => {
  it('holds the place with a skeleton while a read is in flight', () => {
    view({ isReading: true });

    screen.getByRole('status', { name: 'Reading the branches' });
  });

  it('draws nothing once the read is done and there is nothing to offer', () => {
    const { container } = view({ isReading: false });

    expect(container.querySelector('[data-overview-section="next"]')).toBeNull();
  });
});
