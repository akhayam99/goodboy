// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredentialId,
  type IsoDateTime,
  type WorkspaceId,
} from '@goodboy/types';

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

const feed = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('./RunFeed', () => ({
  RunFeed: ({ workspaceId }: { readonly workspaceId: string }) => {
    feed.run(workspaceId);
    return null;
  },
}));

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { HomeTasksFeed } from '.';

const WS = brandId<WorkspaceId>({ value: 'workspace-harborline' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  feed.run.mockClear();
});

afterEach(cleanup);

describe('HomeTasksFeed', () => {
  it('runs nothing while no tracker is connected', () => {
    render(<HomeTasksFeed workspaceId={WS} />);

    expect(feed.run).not.toHaveBeenCalled();
  });

  it('runs the feed for a workspace with a connected tracker', async () => {
    const binding: IntegrationBinding = {
      id: brandId<IntegrationBindingId>({ value: 'binding-github' }),
      workspaceId: WS,
      projectId: null,
      credentialId: brandId<IntegrationCredentialId>({ value: 'credential-github' }),
      createdAt: brandId<IsoDateTime>({ value: '2026-12-01T08:00:00Z' }),
      updatedAt: brandId<IsoDateTime>({ value: '2026-12-01T08:00:00Z' }),
      provider: 'github',
      config: {},
    };
    store.setState({ workspaceIntegrations: { [WS]: [binding] } });
    render(<HomeTasksFeed workspaceId={WS} />);

    await waitFor(() => expect(feed.run).toHaveBeenCalledWith(WS));
  });
});
