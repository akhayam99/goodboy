// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type AgentId, type IsoDateTime, type ProviderRunId } from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { aDelegation, aView } from '../../../auto/testing/autoViewFixtures';
import { getAutoTree, listAutoAttemptsOfDelegation, listAutoDelegations } from '@goodboy/db';
import { registerAutoUserTurnPort } from '../../../auto/autoUserTurnPort';
import {
  makeRuntimeWorld,
  userSays,
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
} from '../../../../store/runtime/auto/testing/runtimeWorld';
import { TailUnderTest } from './testing/TailUnderTest';

const AGENT_ID = brandId<AgentId>({ value: 'agent-implementer' });
const RUN_ID = brandId<ProviderRunId>({ value: 'run-ask' });
const AT = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
const session = aSession({ goal: 'Reinstall dependencies in payments-api' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [anAgent({ id: AGENT_ID, status: 'running' })] },
  });
});

afterEach(() => {
  cleanup();
  registerAutoUserTurnPort({ port: null });
});

const renderDock = ({ hasAsks = true }: { readonly hasAsks?: boolean } = {}) =>
  render(
    <TailUnderTest
      session={session}
      agentId={AGENT_ID}
      lead={<p data-dock-row="">Started by Auto.</p>}
      hasAsks={hasAsks}
      live={null}
      stop={null}
      failure={null}
    />,
  );

describe('ConversationTail', () => {
  it('adds nothing to the chat when there is nothing to say', () => {
    render(
      <TailUnderTest
        session={session}
        agentId={AGENT_ID}
        lead={undefined}
        hasAsks
        live={null}
        stop={null}
        failure={null}
      />,
    );

    expect(document.querySelector('[data-chat-tail]')?.childElementCount).toBe(0);
  });

  it('draws what the page gives at the end of the chat', () => {
    renderDock();

    screen.getByText('Started by Auto.');
  });
});

describe('Auto child recovery at the end of the chat', () => {
  it.each(['no_closing_envelope', 'process_error'])(
    'creates an Auto attempt after one Retry for %s',
    async (reason) => {
      const world = await makeRuntimeWorld({ capUsd: 10 });
      await userSays({ world, id: 'harborline-goal', text: 'Update ledger-core' });
      await autoDelegates({
        world,
        spec: {
          children: [
            {
              role: 'implementer',
              task: 'Update ledger-core',
              reason: 'Acme needs the change',
              mount: 'mount-ledger-core',
            },
          ],
        },
      });
      await autoTurnEnds({ world });
      await childTurnEnds({
        world,
        index: 0,
        text: 'Harborline could not finish.',
        overrides: reason === 'process_error' ? { exit: 'error' } : {},
      });
      if (reason === 'no_closing_envelope') {
        await childTurnEnds({ world, index: 1, text: 'Harborline still could not finish.' });
      }
      await autoTurnEnds({ world });
      const db = world.state.world.db;
      const tree = await getAutoTree({ db, treeId: world.treeId });
      const [delegation] = await listAutoDelegations({ db, treeId: world.treeId });
      if (tree === null || delegation === undefined) {
        throw new Error('The Auto child was not created');
      }
      const targetSession = aSession({ id: tree.sessionId });
      const agentId = delegation.childAgentId;
      stubStoryInvoke({ db_select: [], db_execute: 1 });
      useAppStore.setState({
        sessions: [targetSession],
        sessionPhaseRuns: {
          [targetSession.id]: [
            anAgent({ id: tree.rootAgentId, kind: 'auto', status: 'running' }),
            anAgent({ id: agentId, status: 'failed', parentAgentId: tree.rootAgentId }),
          ],
        },
        autoTreeViews: {
          [targetSession.id]: [
            { ...aView({ phase: tree.phase, delegations: [delegation] }), tree },
          ],
        },
      });
      registerAutoUserTurnPort({
        port: async ({ text, onQueued }) => {
          const result = await world.runtime.say({ treeId: tree.id, text });
          if (result.kind === 'lost') {
            return 'lost';
          }
          onQueued?.({ rowId: result.rowId });
          await world.runtime.settled();
          return 'queued';
        },
      });
      render(
        <TailUnderTest
          session={targetSession}
          agentId={agentId}
          lead={null}
          hasAsks={false}
          live={null}
          stop={null}
          failure={
            reason === 'process_error'
              ? {
                  message: 'The provider failed.',
                  runId: RUN_ID,
                  isRetrying: false,
                  retry: () => {
                    throw new Error('Generic retry must not run');
                  },
                }
              : null
          }
        />,
      );
      expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1);
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      });
      await waitFor(() =>
        expect(world.state.ports.autoTurns.at(-1)?.text).toContain(`delegation ${delegation.id}`),
      );

      await autoDelegates({
        world,
        requestId: 'harborline-retry',
        spec: { children: [{ retryOf: delegation.id, reason: 'The operator asked to retry' }] },
      });
      await autoTurnEnds({ world });

      const repeated = (await listAutoDelegations({ db, treeId: tree.id })).find(
        (row) => row.retryOf === delegation.id,
      );
      if (repeated === undefined) {
        throw new Error('Auto did not create the retry');
      }
      const attempts = await listAutoAttemptsOfDelegation({ db, delegationId: repeated.id });
      expect(attempts).toHaveLength(1);
      expect(attempts[0]?.id).not.toBe(delegation.firstAttemptId);
      expect(repeated.childAgentId).toBe(agentId);
    },
  );
});

describe('Auto child recovery by outcome', () => {
  const ROOT_ID = brandId<AgentId>({ value: 'agent-auto' });

  const renderChild = ({
    outcome,
    status = 'failed',
    reason = null,
    failure = null,
    settledAt = null,
    isReplaced = false,
  }: {
    readonly outcome: 'failed' | 'blocked' | 'timed_out' | 'completed';
    readonly status?: 'failed' | 'stopped';
    readonly reason?: string | null;
    readonly settledAt?: number | null;
    readonly isReplaced?: boolean;
    readonly failure?: ComponentProps<typeof TailUnderTest>['failure'];
  }) => {
    const returned = {
      ...aDelegation({
        key: 'implementer',
        role: 'implementer',
        state: 'settled',
        outcome,
        settledAt,
      }),
      reason,
      target: { mountId: 'mount-ledger-drawers' },
    };
    const next = {
      ...aDelegation({ key: 'reviewer', role: 'reviewer', state: 'running' }),
      target: { mountId: 'mount-ledger-drawers' },
      createdAt: returned.createdAt + 1_000,
    };
    const continueStoppedAgent = vi.fn(async () => undefined);
    useAppStore.setState({
      continueStoppedAgent,
      sessionPhaseRuns: {
        [session.id]: [
          anAgent({ id: ROOT_ID, kind: 'auto', status: 'running' }),
          anAgent({ id: AGENT_ID, status, parentAgentId: ROOT_ID }),
        ],
      },
      autoTreeViews: {
        [session.id]: [aView({ delegations: isReplaced ? [returned, next] : [returned] })],
      },
    });
    render(
      <TailUnderTest
        session={session}
        agentId={AGENT_ID}
        lead={null}
        hasAsks={false}
        live={null}
        stop={null}
        failure={failure}
      />,
    );
    return continueStoppedAgent;
  };

  it.each([false, true])(
    'draws no red recovery for a child that came back, replaced or not (replaced: %s)',
    (isReplaced) => {
      renderChild({ outcome: 'blocked', isReplaced });

      expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
      expect(screen.queryByText('The agent ended with an error.')).toBeNull();
      expect(screen.queryByText(/can't go on/)).toBeNull();
    },
  );

  it.each(['failed', 'timed_out'] as const)(
    'gives a child that ended %s one Retry through Auto',
    async (outcome) => {
      const continueStoppedAgent = renderChild({ outcome });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      });

      expect(continueStoppedAgent).toHaveBeenCalledWith({
        sessionId: session.id,
        agentId: AGENT_ID,
      });
    },
  );

  it('keeps the silence reason and Retry for a child the silence stopped', async () => {
    const continueStoppedAgent = renderChild({
      outcome: 'timed_out',
      status: 'stopped',
      reason: 'no_activity',
    });

    screen.getByText('No output for 30 minutes. Its work is kept.');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });

    expect(continueStoppedAgent).toHaveBeenCalledWith({
      sessionId: session.id,
      agentId: AGENT_ID,
    });
  });

  it('retries a failed message with its own run after the delegation completed', async () => {
    const retry = vi.fn();
    const continueStoppedAgent = renderChild({
      outcome: 'completed',
      failure: { message: 'The provider failed.', runId: RUN_ID, isRetrying: false, retry },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });

    expect(retry).toHaveBeenCalledOnce();
    expect(continueStoppedAgent).not.toHaveBeenCalled();
  });

  it('keeps the message of the failure with one Retry', () => {
    renderChild({
      outcome: 'failed',
      failure: { message: 'The provider failed.', runId: RUN_ID, isRetrying: false, retry: null },
    });

    screen.getByText('The provider failed.');
    expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1);
  });

  it('hides Retry while The Lead is working, so a second click cannot queue twice', () => {
    useAppStore.setState({
      agentTurnState: { [ROOT_ID]: { kind: 'running', runId: RUN_ID, startedAt: AT } },
    });
    renderChild({ outcome: 'failed' });

    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('stops offering the old failure once a later reply on the page went through', () => {
    const settledAt = Date.parse(AT) - 60_000;
    useAppStore.setState({
      transcripts: {
        [AGENT_ID]: [
          {
            kind: 'user_text',
            runId: RUN_ID,
            text: 'Try again with the retry cap lowered.',
            at: AT,
          },
          { kind: 'assistant_text', runId: RUN_ID, delta: 'The retry cap is lowered.', at: AT },
        ],
      },
    });
    renderChild({ outcome: 'failed', settledAt });

    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(screen.queryByText('The agent ended with an error.')).toBeNull();
  });

  it('keeps the old failure while the only message sent is older than the settlement', () => {
    const settledAt = Date.parse(AT) + 60_000;
    useAppStore.setState({
      transcripts: {
        [AGENT_ID]: [{ kind: 'user_text', runId: RUN_ID, text: 'Fix the retry cap.', at: AT }],
      },
    });
    renderChild({ outcome: 'failed', settledAt });

    expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1);
  });
});
