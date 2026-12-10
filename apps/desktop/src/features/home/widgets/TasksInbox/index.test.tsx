// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { NewTaskRow } from '../../../inbox/newTaskRow';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { TasksInbox } from '.';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });

const rowOf = ({
  id,
  isError,
}: {
  readonly id: string;
  readonly isError: boolean;
}): NewTaskRow => ({
  key: `${isError ? 'sentry' : 'linear'}:${id}`,
  provider: isError ? 'sentry' : 'linear',
  identifier: isError ? `PAYMENTS-API-${id}` : `HBL-${id}`,
  title: isError ? `TypeError in ledger export ${id}` : `Ledger task ${id}`,
  context: 'Harborline',
  isError,
  isOpenable: true,
});

const FACTS: HomeFacts = {
  isLoading: false,
  workspaceId: WS,
  hasSessions: true,
  needsYou: [],
  running: [],
  counts: { needsYou: 0, open: 0, running: 0, review: 0 },
  toFinish: 0,
};

const BINDING: IntegrationBinding = {
  id: brandId<IntegrationBindingId>({ value: 'binding-linear' }),
  workspaceId: WS,
  projectId: null,
  credentialId: brandId<IntegrationCredentialId>({ value: 'credential-linear' }),
  createdAt: brandId<IsoDateTime>({ value: '2026-12-01T08:00:00Z' }),
  updatedAt: brandId<IsoDateTime>({ value: '2026-12-01T08:00:00Z' }),
  provider: 'github',
  config: {},
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    taskFeedLoading: { [WS]: false },
    workspaceIntegrations: { [WS]: [BINDING] },
  });
});

afterEach(cleanup);

describe('TasksInbox rows', () => {
  it('says a tracker failed instead of nothing new, and a retry asks the feed again', () => {
    store.setState({ taskFeedFailed: { [WS]: ['linear'] } });
    render(<TasksInbox facts={FACTS} size="M" />);

    screen.getByText("Couldn't load Linear.");
    expect(screen.queryByText('Nothing new since you last looked.')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(store.getState().taskFeedRetries[WS]).toBe(1);
  });

  it('keeps the rows and names the tracker that failed', () => {
    store.setState({
      taskNewRows: { [WS]: [rowOf({ id: '1', isError: false })] },
      taskFeedFailed: { [WS]: ['sentry', 'jira'] },
    });
    render(<TasksInbox facts={FACTS} size="M" />);

    screen.getByText('Ledger task 1');
    screen.getByText("Couldn't load Sentry, Jira.");
  });

  it('says nothing new only when every tracker answered', () => {
    render(<TasksInbox facts={FACTS} size="M" />);

    screen.getByText('Nothing new since you last looked.');
  });

  it('goes back to All when the errors are gone while the Errors filter is on', () => {
    store.setState({
      taskNewRows: {
        [WS]: [rowOf({ id: '1', isError: false }), rowOf({ id: '7K1', isError: true })],
      },
    });
    render(<TasksInbox facts={FACTS} size="M" />);
    fireEvent.click(screen.getByRole('button', { name: 'Errors 1' }));
    expect(screen.queryByText('Ledger task 1')).toBeNull();

    act(() => {
      store.setState({ taskNewRows: { [WS]: [rowOf({ id: '1', isError: false })] } });
    });

    screen.getByText('Ledger task 1');
    expect(screen.queryByText('No new errors.')).toBeNull();

    act(() => {
      store.setState({
        taskNewRows: {
          [WS]: [rowOf({ id: '1', isError: false }), rowOf({ id: '8K2', isError: true })],
        },
      });
    });

    screen.getByText('Ledger task 1');
    screen.getByRole('button', { name: 'Errors 1' });
  });
});
