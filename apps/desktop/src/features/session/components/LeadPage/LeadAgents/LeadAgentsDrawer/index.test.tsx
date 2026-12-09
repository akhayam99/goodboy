// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { NOW_SESSION } from '../../../../central/now/testing/nowModelOf';
import { LeadAgentsDrawer } from './index';

const session = aSession({ id: NOW_SESSION });

let useAppStore: StoryStore;

const ROOT = brandId<AgentId>({ value: 'agent-lead-root' });

const childOf = ({
  id,
  name,
  status,
}: {
  id: string;
  name: string;
  status: 'running' | 'completed';
}) =>
  anAgent({
    id: brandId<AgentId>({ value: id }),
    sessionId: NOW_SESSION,
    name,
    status,
    kind: 'implementer',
    parentAgentId: ROOT,
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('LeadAgentsDrawer', () => {
  it('lists every agent under the Lead in a group for who is working and one for who ended', () => {
    useAppStore.setState({
      currentWorkspaceId: session.workspaceId,
      currentSessionId: NOW_SESSION,
      sessions: [session],
      sessionPhaseRuns: {
        [NOW_SESSION]: [
          anAgent({ id: ROOT, sessionId: NOW_SESSION, name: 'Lead', kind: 'auto' }),
          childOf({ id: 'agent-a', name: 'Fix payments-api CI', status: 'running' }),
          childOf({ id: 'agent-b', name: 'Review ledger-core', status: 'completed' }),
          childOf({ id: 'agent-c', name: 'Plan notify-relay', status: 'completed' }),
        ],
      },
    });

    render(<LeadAgentsDrawer sessionId={NOW_SESSION} rootAgentId={ROOT} onClose={() => {}} />);

    const working = screen.getByRole('list', { name: 'In progress' });
    const ended = screen.getByRole('list', { name: 'Finished' });
    expect(within(working).getAllByRole('button', { name: /^Open / })).toHaveLength(1);
    expect(within(ended).getAllByRole('button', { name: /^Open / })).toHaveLength(2);
  });

  it('says there are no agents yet for a Lead that started none', () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [NOW_SESSION]: [anAgent({ id: ROOT, sessionId: NOW_SESSION, name: 'Lead', kind: 'auto' })],
      },
    });

    render(<LeadAgentsDrawer sessionId={NOW_SESSION} rootAgentId={ROOT} onClose={() => {}} />);

    screen.getByText('No agents for now.');
  });
});
