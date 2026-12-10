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
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { currentStack } from '../../../../../../store/slices/navigation/currentStack';
import { selectOpenDrawer } from '../../../../../../store/slices/drawer/selectOpenDrawer';
import { aDelegation, aView } from '../../../../../auto/testing/autoViewFixtures';
import { NOW_SESSION } from '../../../../central/now/testing/nowModelOf';
import { LeadAgentsChip } from '.';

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

const seedRun = () =>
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

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('LeadAgentsChip', () => {
  it('starts closed: one chip with the count, no list on the page', () => {
    seedRun();

    render(<LeadAgentsChip sessionId={NOW_SESSION} rootAgentId={ROOT} />);

    const chip = screen.getByRole('button', { name: 'Agents 2' });
    expect(chip.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^Open / })).toHaveLength(0);
  });

  it('opens a popover with a row per agent and opens one agent on a click', async () => {
    seedRun();
    render(<LeadAgentsChip sessionId={NOW_SESSION} rootAgentId={ROOT} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agents 2' }));

    screen.getByRole('dialog', { name: 'Agents of this run' });
    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(2);
    fireEvent.click(screen.getByText('Review ledger-core'));
    const stack = currentStack(useAppStore.getState());
    expect(stack.entries[stack.index]?.place).toMatchObject({ view: { agentId: GRANDCHILD } });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('names two agents of one role by what each is doing', () => {
    const scoutOf = ({ key }: { readonly key: string }) =>
      agentOf({
        id: brandId<AgentId>({ value: `agent-${key}` }),
        name: 'Scout',
        status: 'running',
        parent: ROOT,
      });
    const view = aView({
      delegations: ['ledger-core', 'payments-api'].map((key) =>
        aDelegation({ key, role: 'scout', state: 'running' }),
      ),
    });
    seedRun();
    useAppStore.setState({
      sessionPhaseRuns: {
        [NOW_SESSION]: [
          agentOf({ id: ROOT, name: 'Lead', status: 'running' }),
          scoutOf({ key: 'ledger-core' }),
          scoutOf({ key: 'payments-api' }),
        ],
      },
      autoTreeViews: { [NOW_SESSION]: [{ ...view, tree: { ...view.tree, rootAgentId: ROOT } }] },
    });
    render(<LeadAgentsChip sessionId={NOW_SESSION} rootAgentId={ROOT} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agents 2' }));

    screen.getByText('work for ledger-core');
    screen.getByText('work for payments-api');
    expect(screen.queryByText('Scout')).toBeNull();
  });

  it('keeps the popover short and sends the rest to the full list', async () => {
    const children = Array.from({ length: 17 }, (_, index) =>
      agentOf({
        id: brandId<AgentId>({ value: `agent-child-${index}` }),
        name: `Check notify-relay ${index}`,
        status: index < 3 ? 'running' : 'completed',
        parent: ROOT,
      }),
    );
    seedRun();
    useAppStore.setState({
      sessionPhaseRuns: {
        [NOW_SESSION]: [agentOf({ id: ROOT, name: 'Lead', status: 'running' }), ...children],
      },
    });
    render(<LeadAgentsChip sessionId={NOW_SESSION} rootAgentId={ROOT} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agents 17' }));

    expect(screen.getAllByRole('button', { name: /^Open / })).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Show all agents' }));
    expect(selectOpenDrawer(useAppStore.getState())).toMatchObject({
      kind: 'lead-agents',
      sessionId: NOW_SESSION,
      payload: { rootAgentId: ROOT },
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says there are no agents yet instead of drawing an empty shell', () => {
    seedRun();
    useAppStore.setState({
      sessionPhaseRuns: { [NOW_SESSION]: [agentOf({ id: ROOT, name: 'Lead', status: 'running' })] },
    });
    render(<LeadAgentsChip sessionId={NOW_SESSION} rootAgentId={ROOT} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agents 0' }));

    screen.getByText('No agents for now.');
    expect(screen.queryByRole('button', { name: 'Show all agents' })).toBeNull();
  });
});
