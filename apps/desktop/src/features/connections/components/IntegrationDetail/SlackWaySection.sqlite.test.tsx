// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { cleanup, render, screen } from '@testing-library/react';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { ToolOwnSections } from './ToolOwnSections';

type DrawParams = {
  readonly userId: string;
};

let useAppStore: StoryStore;

const draw = ({ userId }: DrawParams) => {
  const workspaceId = nextWorkspaceId();
  const binding = aSlackBinding({ workspaceId, config: { userId } });
  useAppStore.setState({
    workspaceIntegrations: { [workspaceId]: [binding] },
    teamFeeds: {},
    refreshSlackChannels: async () => undefined,
  });
  return render(
    <ToastProvider>
      <ToolOwnSections workspaceId={workspaceId} binding={binding} />
    </ToastProvider>,
  );
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
});

afterEach(cleanup);

describe('SlackWaySection', () => {
  it('has its heading when the account says who I am', async () => {
    draw({ userId: 'U-ME' });

    await screen.findByText('How you write');
    await screen.findByText('Your channels are still being read.');
  });

  it('draws no heading for an old account that does not say who I am', async () => {
    draw({ userId: '' });

    await screen.findByText('Signature');
    expect(screen.queryByText('How you write')).toBeNull();
  });
});
