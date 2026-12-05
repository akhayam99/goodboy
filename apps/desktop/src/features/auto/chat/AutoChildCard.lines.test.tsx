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
  type ProjectId,
  type ProviderRunId,
  type TelemetryRecordId,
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
import { aMountView } from '../../session/testing/aMountView';
import { aProjectMountOf } from '../../session/testing/aProjectMountOf';
import { aDelegation, FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { AutoChildCard } from './AutoChildCard';
import { delegationCardOf } from './delegationCardOf';

let useAppStore: StoryStore;

const CHILD = brandId<AgentId>({ value: 'agent-impl' });
const MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });

const aMount = () =>
  aProjectMountOf({
    view: aMountView({
      key: 'ledger-core',
      sessionId: FIXTURE_SESSION,
      projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
      projectName: 'ledger-core',
      branch: 'ak/fix-retry',
    }),
    worktreePath: '/work/ledger-core',
  });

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
  readonly preexisting?: ReadonlyArray<string>;
  readonly checksRun?: Record<string, unknown>;
  readonly checks?: ReadonlyArray<Record<string, unknown>>;
};

const resultOf = ({
  envelope,
  files,
  preexisting = [],
  checksRun,
  checks = [{ name: 'test', status: 'pass', source: 'child_claim' }],
}: ResultParams) => ({
  schemaVersion: 1,
  declared: {
    completion: 'done',
    summary: 'Raised the retry limit in ledger-core. 14 passed.',
    ...(envelope === null ? {} : { envelope }),
  },
  verified: {
    changedFiles: [
      ...files.map((path) => ({ path, ownership: 'attempt' })),
      ...preexisting.map((path) => ({ path, ownership: 'preexisting' })),
    ],
    checks,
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
  it('names the model that ran on the card', () => {
    show({ state: 'settled', result: resultOf({ envelope: OK, files: ['src/retry/policy.ts'] }) });

    const line = document.querySelector('[data-attribution]');
    expect(line?.textContent).toContain('Opus');
  });

  it('names both models when the run fell back to another provider', () => {
    const RUN = brandId<ProviderRunId>({ value: 'run-fallback' });
    useAppStore.setState({
      agentRunHistory: { [CHILD]: [RUN] },
      sessionTelemetry: {
        [FIXTURE_SESSION]: [
          {
            id: brandId<TelemetryRecordId>({ value: 'rec-fallback' }),
            runId: RUN,
            sessionId: FIXTURE_SESSION,
            kind: 'turn',
            provider: 'codex',
            model: 'gpt-5',
            inputTokens: 1,
            outputTokens: 1,
            estimatedCostUsd: 0,
            recordedAt: brandId<IsoDateTime>({ value: '2026-06-08T10:00:42.000Z' }),
          },
        ],
      },
    });
    show({ state: 'settled', result: resultOf({ envelope: OK, files: ['src/retry/policy.ts'] }) });

    expect(document.querySelector('[data-attribution]')?.textContent).toMatch(/Claude .+ → Codex /);
  });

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

  it('opens the whole diff of the mount worktree', () => {
    const openDrawer = vi.fn();
    useAppStore.setState({
      openDrawer,
      sessionProjectMounts: { [FIXTURE_SESSION]: [aMount()] },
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
      payload: { source: { kind: 'worktree', worktreePath: '/work/ledger-core' }, path: null },
    });
  });

  it('names the verdict, not the state word, for the screen reader', () => {
    show({
      state: 'settled',
      result: resultOf({
        envelope: { verdict: 'not_ok', said: 'The fifth retry test fails.', needs: '', notes: [] },
        files: [],
      }),
    });

    expect(
      screen
        .getByRole('button', { name: /^Open Raise the retry limit to 5/ })
        .getAttribute('aria-label'),
    ).toBe('Open Raise the retry limit to 5, not ok');
  });

  it('says the app ran the checks when the harness did', () => {
    show({
      state: 'settled',
      result: resultOf({
        envelope: OK,
        files: [],
        checksRun: { verdict: 'green', reason: null, commit: null },
        checks: [{ name: 'test', status: 'pass', source: 'harness' }],
      }),
    });

    screen.getByText('App ran: Checks green: test');
  });

  it('shows no Changes link when only left over files are listed', () => {
    show({
      state: 'settled',
      result: resultOf({ envelope: OK, files: [], preexisting: ['README.md'] }),
    });

    expect(screen.queryByRole('button', { name: 'Changes' })).toBeNull();
    expect(screen.queryByText(/file/)).toBeNull();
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
