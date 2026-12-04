// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type ProviderRunId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../actions/components/ObjectMenuProvider';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { aDelegation, FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { AutoChildCard } from './AutoChildCard';
import { delegationCardOf } from './delegationCardOf';

let useAppStore: StoryStore;

const CHILD = brandId<AgentId>({ value: 'agent-impl' });
const MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessionPhaseRuns: {
      [FIXTURE_SESSION]: [
        anAgent({
          id: CHILD,
          sessionId: FIXTURE_SESSION,
          name: 'Raise the retry limit to 5',
          status: 'running',
          kind: 'implementer',
        }),
      ],
    },
  });
});

afterEach(cleanup);

type ResultParams = {
  readonly envelope: Record<string, unknown> | null;
  readonly files: ReadonlyArray<string>;
  readonly checksRun?: Record<string, unknown>;
};

const resultOf = ({ envelope, files, checksRun }: ResultParams) => ({
  schemaVersion: 1,
  declared: {
    completion: 'done',
    summary: 'Raised the retry limit in ledger-core. 14 passed.',
    ...(envelope === null ? {} : { envelope }),
  },
  verified: {
    changedFiles: files.map((path) => ({ path, ownership: 'attempt' })),
    checks: [{ name: 'test', status: 'pass', source: 'child_claim' }],
    ...(checksRun === undefined ? {} : { checksRun }),
  },
  artifacts: [],
  openQuestions: [],
  reason: null,
});

type ShowParams = {
  readonly state: 'running' | 'settled';
  readonly outcome?: 'completed' | 'failed' | 'blocked';
  readonly result?: unknown;
  readonly onOpen?: (agentId: AgentId) => void;
};

const show = ({ state, outcome = 'completed', result = null, onOpen = vi.fn() }: ShowParams) => {
  const delegation = {
    ...aDelegation({
      key: 'impl',
      role: 'implementer',
      state,
      outcome: state === 'settled' ? outcome : null,
      result,
    }),
    target: { mountId: MOUNT },
  };
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <AutoChildCard
          sessionId={FIXTURE_SESSION}
          delegation={delegation}
          card={delegationCardOf({ delegation, childAgent: null })}
          name="Raise the retry limit to 5"
          revision={null}
          onOpen={onOpen}
        />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
};

const OK = {
  verdict: 'ok',
  said: 'Retry limit 3 to 5; a test for the fifth retry added.',
  needs: '',
  notes: [],
};

describe('the three line Lead agent card', () => {
  it('reads ok, what it said, what changed and who ran the checks', () => {
    show({
      state: 'settled',
      result: resultOf({
        envelope: OK,
        files: ['src/retry/policy.ts', 'src/retry/policy.test.ts'],
      }),
    });

    screen.getByText('ok');
    screen.getByText('Retry limit 3 to 5; a test for the fifth retry added.');
    screen.getByText('2 files');
    screen.getByText('Agent said: test passed');
    screen.getByRole('button', { name: 'Transcript' });
    screen.getByRole('button', { name: 'Changes' });
  });

  it('reads not ok with what the agent needs', () => {
    show({
      state: 'settled',
      result: resultOf({
        envelope: {
          verdict: 'not_ok',
          said: 'The fifth retry test fails: backoff stops at 4 attempts.',
          needs: 'backoff.ts also caps retries; it is a third file.',
          notes: [],
        },
        files: ['src/retry/policy.test.ts'],
      }),
    });

    screen.getByText('not ok');
    screen.getByText('The fifth retry test fails: backoff stops at 4 attempts.');
    screen.getByText('needs');
    screen.getByText('backoff.ts also caps retries; it is a third file.');
  });

  it('reads blocked with what it needs and no Changes link when nothing changed', () => {
    show({
      state: 'settled',
      outcome: 'blocked',
      result: resultOf({
        envelope: {
          verdict: 'blocked',
          said: 'Cannot run the subscription tests: the test database is down.',
          needs: 'start the test database',
          notes: [],
        },
        files: [],
      }),
    });

    screen.getByText('blocked');
    screen.getByText('start the test database');
    expect(screen.queryByRole('button', { name: 'Changes' })).toBeNull();
    screen.getByRole('button', { name: 'Transcript' });
  });

  it('shows today card text and its status word when the envelope is missing', () => {
    show({ state: 'settled', result: resultOf({ envelope: null, files: [] }) });

    screen.getByText('Raised the retry limit in ledger-core. 14 passed.');
    screen.getByText('Done');
    expect(screen.queryByText('ok')).toBeNull();
  });

  it('shows the live line while running and no verdict', () => {
    useAppStore.setState({
      transcripts: {
        [CHILD]: [
          {
            kind: 'file_edit',
            runId: brandId<ProviderRunId>({ value: 'run-impl' }),
            path: 'src/retry/policy.ts',
            editType: 'modify',
            at: brandId<IsoDateTime>({ value: '2026-10-29T09:00:00.000Z' }),
          },
        ],
      },
    });
    show({ state: 'running' });

    screen.getByText('Running');
    expect(screen.queryByText('ok')).toBeNull();
    screen.getByText('Editing policy.ts');
    screen.getByRole('button', { name: 'Transcript' });
  });

  it('opens the transcript of that agent from the card', () => {
    const openDrawer = vi.fn();
    useAppStore.setState({ openDrawer });
    show({ state: 'settled', result: resultOf({ envelope: OK, files: [] }) });

    fireEvent.click(screen.getByRole('button', { name: 'Transcript' }));

    expect(openDrawer).toHaveBeenCalledWith({
      kind: 'transcript',
      sessionId: FIXTURE_SESSION,
      payload: { agentId: CHILD },
    });
  });

  it('opens the first changed file in the diff of the mount worktree', () => {
    const openDrawer = vi.fn();
    useAppStore.setState({
      openDrawer,
      sessionProjectMounts: {
        [FIXTURE_SESSION]: [{ mountId: MOUNT, worktreePath: '/work/ledger-core' } as never],
      },
    });
    show({
      state: 'settled',
      result: resultOf({
        envelope: OK,
        files: ['src/retry/policy.ts', 'src/retry/policy.test.ts'],
      }),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Changes' }));

    expect(openDrawer).toHaveBeenCalledWith({
      kind: 'file-diff',
      sessionId: FIXTURE_SESSION,
      payload: {
        source: { kind: 'worktree', worktreePath: '/work/ledger-core' },
        path: 'src/retry/policy.ts',
      },
    });
  });

  it('opens the agent when its worktree is not known', () => {
    const onOpen = vi.fn();
    show({
      state: 'settled',
      result: resultOf({ envelope: OK, files: ['src/retry/policy.ts'] }),
      onOpen,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Changes' }));

    expect(onOpen).toHaveBeenCalledWith(CHILD);
  });
});
