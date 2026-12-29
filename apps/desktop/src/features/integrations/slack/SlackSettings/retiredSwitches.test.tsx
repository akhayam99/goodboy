// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SlackIntegrationBinding, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { aSlackBinding } from '../testing/aSlackBinding';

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

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const OLD_YES = aSlackBinding({
  workspaceId: HARBORLINE,
  config: {
    includePrivate: true,
    signature: { agents: true, own: true, text: 'Written with Goodboy' },
  },
});

let useAppStore: StoryStore;
let SlackChannels: typeof import('./SlackChannels').SlackChannels;
let SlackSignature: typeof import('./SlackSignature').SlackSignature;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ SlackChannels } = await import('./SlackChannels'));
  ({ SlackSignature } = await import('./SlackSignature'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({
    slack_list_channels: [{ id: 'C1', name: 'payments', kind: 'public', memberCount: 4 }],
  });
  useAppStore.setState({
    slackChannels: {},
    workspaceIntegrations: { [HARBORLINE]: [OLD_YES] },
  });
});

afterEach(cleanup);

const savedBinding = () =>
  useAppStore
    .getState()
    .workspaceIntegrations[HARBORLINE]?.find(
      (entry): entry is SlackIntegrationBinding => entry.provider === 'slack',
    );

describe('the Slack settings with an old yes to the two switches that did nothing', () => {
  it('draws neither of them, and still saves a followed channel', async () => {
    render(
      <>
        <SlackChannels workspaceId={HARBORLINE} slack={OLD_YES} />
        <SlackSignature workspaceId={HARBORLINE} slack={OLD_YES} />
      </>,
    );
    fireEvent.click(await screen.findByText('#payments'));

    await waitFor(() =>
      expect(savedBinding()?.config.followedChannels).toEqual([{ id: 'C1', name: 'payments' }]),
    );
    expect(screen.getAllByRole('switch').map((one) => one.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
    ]);
    expect(screen.queryByText(/Private channels|Also under your messages/)).toBeNull();
  });
});
