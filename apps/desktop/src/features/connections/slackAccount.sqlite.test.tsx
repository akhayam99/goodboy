// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { ToastProvider } from '../../shared/components/Toast';
import { aSlackBinding } from '../integrations/slack/testing/aSlackBinding';
import { reachOf } from '../team/rows/testing/teamFixtures';
import type { TeamReach } from '../team/rows/teamSnapshot';
import { ConnectionsStudio } from './components/ConnectionsStudio';
import { connectionPaletteEntries } from './connectionPaletteEntries';

const WAIT = { timeout: 10_000 };
const HARBORLINE = {
  ...buildStoryWorkspace({ id: nextWorkspaceId(), name: 'Harborline' }),
  slug: 'harborline',
};
const NORTHWIND = {
  ...buildStoryWorkspace({ id: nextWorkspaceId(), name: 'Northwind' }),
  slug: 'northwind',
};

let useAppStore: StoryStore;

type OpenParams = {
  readonly isIn: 'harborline' | 'northwind';
};

type BindParams = {
  readonly workspaceId: WorkspaceId;
  readonly channel: string;
};

const bind = ({ workspaceId, channel }: BindParams) =>
  aSlackBinding({
    workspaceId,
    config: { userName: 'Robin Hale', followedChannels: [{ id: `C-${channel}`, name: channel }] },
  });

const openFromPalette = ({ isIn }: OpenParams) => {
  const currentWorkspace = isIn === 'harborline' ? HARBORLINE : NORTHWIND;
  useAppStore.setState({ currentWorkspaceId: currentWorkspace.id });
  connectionPaletteEntries({ providers: [], hasWorkspace: true })
    .find(({ label }) => label === 'Slack')
    ?.run();
  const opened = useAppStore.getState().appStudio;
  if (opened?.kind !== 'connections') {
    throw new Error('the entry did not open the accounts');
  }
  render(
    <ToastProvider>
      <ConnectionsStudio
        currentWorkspace={currentWorkspace}
        focus={opened.focus}
        onClose={() => undefined}
      />
    </ToastProvider>,
  );
};

const feedOf = (rights: Partial<TeamReach['rights']>) => {
  const base = reachOf();
  return {
    person: { source: 'slack' as const, teamId: 'T-harborline', userId: 'U-ME' },
    reach: { ...base, rights: { ...base.rights, ...rights } },
    channels: [],
    marks: [],
    channelReads: [],
    agentWrites: [],
    rows: [],
    threadFailures: [],
    waiting: null,
  };
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace: HARBORLINE });
  await insertWorkspace({ db, workspace: NORTHWIND });
  stubStoryInvoke({
    integration_credential_has_secret: true,
    slack_validate_connection: {
      teamId: 'T-harborline',
      teamName: 'Harborline',
      userId: 'U-ME',
      userName: 'Robin Hale',
    },
    slack_list_channels: () => [],
    slack_list_users: () => [],
  });
});

afterEach(cleanup);

describe('the Slack row of the palette', () => {
  it('offers to connect when the workspace has no Slack, even if another one has it', async () => {
    useAppStore.setState({
      workspaceIntegrations: {
        [HARBORLINE.id]: [],
        [NORTHWIND.id]: [bind({ workspaceId: NORTHWIND.id, channel: 'payments-api' })],
      },
    });
    openFromPalette({ isIn: 'harborline' });

    await screen.findByRole('region', { name: 'Connect Slack' }, WAIT);
    expect(screen.queryByText('Robin Hale')).toBeNull();
  });

  it('opens the account with its key, channels and signature in one page', async () => {
    useAppStore.setState({
      workspaceIntegrations: {
        [HARBORLINE.id]: [bind({ workspaceId: HARBORLINE.id, channel: 'payments-api' })],
      },
    });
    openFromPalette({ isIn: 'harborline' });

    const account = within(await screen.findByRole('region', { name: 'Account' }, WAIT));
    account.getByText('Robin Hale');
    await screen.findByText('#payments-api', undefined, WAIT);
    screen.getByRole('region', { name: 'Signature' });
  });

  it('leads from its signature to the one of the replies you draft', async () => {
    useAppStore.setState({
      workspaceIntegrations: {
        [HARBORLINE.id]: [bind({ workspaceId: HARBORLINE.id, channel: 'payments-api' })],
      },
    });
    openFromPalette({ isIn: 'harborline' });

    const signature = within(await screen.findByRole('region', { name: 'Signature' }, WAIT));
    expect(signature.getAllByRole('switch')).toHaveLength(1);
    fireEvent.click(signature.getByRole('button', { name: 'Open Sign replies' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'rules',
      section: 'review-replies',
      row: 'attribution',
    });
  });

  it.each([
    ['harborline', '#payments-api', '#ledger-core'],
    ['northwind', '#ledger-core', '#payments-api'],
  ] as const)(
    'opens the choices of %s when two workspaces read the same Slack',
    async (isIn, own, other) => {
      useAppStore.setState({
        workspaceIntegrations: {
          [HARBORLINE.id]: [bind({ workspaceId: HARBORLINE.id, channel: 'payments-api' })],
          [NORTHWIND.id]: [bind({ workspaceId: NORTHWIND.id, channel: 'ledger-core' })],
        },
      });
      openFromPalette({ isIn });

      await screen.findByText(own, undefined, WAIT);
      expect(screen.queryByText(other)).toBeNull();
    },
  );
});

describe('the key on the Slack account', () => {
  it.each([
    [{ canReply: false, canReact: false }, 'This key can only read Slack'],
    [{ canReply: false, canReact: true }, "This key can't send messages"],
  ])('says what it cannot do', async (rights, words) => {
    useAppStore.setState({
      workspaceIntegrations: {
        [HARBORLINE.id]: [bind({ workspaceId: HARBORLINE.id, channel: 'payments-api' })],
      },
      teamFeeds: { [HARBORLINE.id]: feedOf(rights) },
    });
    openFromPalette({ isIn: 'harborline' });

    const account = within(await screen.findByRole('region', { name: 'Account' }, WAIT));
    await waitFor(() => account.getByText(words), WAIT);
  });

  it('says nothing of its rights before they are read', async () => {
    useAppStore.setState({
      workspaceIntegrations: {
        [HARBORLINE.id]: [bind({ workspaceId: HARBORLINE.id, channel: 'payments-api' })],
      },
    });
    openFromPalette({ isIn: 'harborline' });

    const account = within(await screen.findByRole('region', { name: 'Account' }, WAIT));
    expect(account.queryByText(/^This key/)).toBeNull();
  });
});
