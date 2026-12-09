// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { currentStack } from '../../../../../store/slices/navigation/currentStack';
import { NOW_SESSION } from '../../../central/now/testing/nowModelOf';
import { LeadAgents } from './index';

const session = aSession({ id: NOW_SESSION });

let useAppStore: StoryStore;

const ROOT = brandId<AgentId>({ value: 'agent-lead-root' });
const CHILD = brandId<AgentId>({ value: 'agent-ci-fixer' });
const GRANDCHILD = brandId<AgentId>({ value: 'agent-reviewer' });

const agentOf = ({
  id,
  name,
  status,
  parent,
}: {
  readonly id: AgentId;
  readonly name: string;
  readonly status: 'running' | 'completed';
  readonly parent?: AgentId;
}) =>
  anAgent({
    id,
    sessionId: NOW_SESSION,
    name,
    status,
    kind: parent === undefined ? 'auto' : 'implementer',
    ...(parent !== undefined && { parentAgentId: parent }),
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('LeadAgents', () => {
  it('lists every agent under the Lead with its state and opens one on a click', () => {
    useAppStore.setState({
      currentWorkspaceId: session.workspaceId,
      currentSessionId: NOW_SESSION,
      sessions: [session],
      sessionPhaseRuns: {
        [NOW_SESSION]: [
          agentOf({ id: ROOT, name: 'Lead', status: 'running' }),
          agentOf({ id: CHILD, name: 'Fix payments-api CI', status: 'running', parent: ROOT }),
          agentOf({
            id: GRANDCHILD,
            name: 'Review ledger-core',
            status: 'completed',
            parent: CHILD,
          }),
        ],
      },
    });

    render(<LeadAgents sessionId={NOW_SESSION} rootAgentId={ROOT} />);

    screen.getByRole('button', { name: /Agents 2/ });
    const rows = screen.getAllByRole('button', { name: /^Open / });
    expect(rows).toHaveLength(2);
    fireEvent.click(screen.getByText('Review ledger-core'));
    const stack = currentStack(useAppStore.getState());
    expect(stack.entries[stack.index]?.place).toMatchObject({ view: { agentId: GRANDCHILD } });
  });

  it('draws nothing for a Lead that started no agent', () => {
    useAppStore.setState({
      sessionPhaseRuns: { [NOW_SESSION]: [agentOf({ id: ROOT, name: 'Lead', status: 'running' })] },
    });

    const { container } = render(<LeadAgents sessionId={NOW_SESSION} rootAgentId={ROOT} />);

    expect(container.textContent).toBe('');
  });
});
