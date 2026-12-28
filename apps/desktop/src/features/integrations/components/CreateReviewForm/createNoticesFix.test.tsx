// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { PrPushFailedError } from '../../../../store/slices/github/PrPushFailedError';
import { FIX_RUN_MOUNT, SESSION_ID } from '../../../../app/components/MockScene/scenes/resolveSeed';
import { seedFixingPush } from '../../../../app/components/MockScene/scenes/surfaces/fixing-push/fixingPushSeed';
import { PushFixPageContext } from '../../../../shared/hooks/useIsPushFixShown/pushFixPageContext';
import { CreateNotices } from './CreateNotices';
import type { CreateReviewNouns } from './types';

const { mountId, branch } = FIX_RUN_MOUNT;

const NOUNS: CreateReviewNouns = {
  long: 'pull request',
  create: 'Create pull request',
  createDraft: 'Create draft',
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedFixingPush({ kind: 'push' });
});

afterEach(cleanup);

type FormParams = {
  readonly error: PrPushFailedError | null;
};

const formOf = ({ error }: FormParams) => (
  <CreateNotices
    sessionId={SESSION_ID}
    mountId={mountId}
    hasPushStep={false}
    nouns={NOUNS}
    failure={error === null ? null : { error }}
    draft={{ title: 'Ledger export', body: '', base: 'main', isDraft: false }}
    onRetry={async () => undefined}
  />
);

const failed = (): PrPushFailedError => new PrPushFailedError({ branch, mountId, output: 'boom' });

describe('the push fix on the create form', () => {
  it('tells the running fix where no page tells it', () => {
    render(formOf({ error: null }));
    screen.getByText('Fixing the push');
    cleanup();

    render(formOf({ error: failed() }));
    expect(document.querySelectorAll('[data-item-work]')).toHaveLength(1);
  });

  it('gives way to the line of the branch page, and offers no second agent', () => {
    const page = { place: 'line' as const, mountId };
    const view = render(
      <PushFixPageContext.Provider value={page}>
        {formOf({ error: null })}
      </PushFixPageContext.Provider>,
    );
    expect(document.querySelector('[data-item-work]')).toBeNull();

    view.rerender(
      <PushFixPageContext.Provider value={page}>
        {formOf({ error: failed() })}
      </PushFixPageContext.Provider>,
    );
    screen.getByText("Couldn't open the pull request");
    expect(document.querySelector('[data-item-work]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fix with an agent' })).toBeNull();
  });
});
