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
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { captureLocation } from '../../../../../store/slices/navigation/captureLocation';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import { NOW_SESSION } from '../../../central/now/testing/nowModelOf';
import { branchGroupsOf } from '../../../branchGroupsOf';
import { markBranchWorkReturn } from '../../../markBranchWorkReturn';
import type { SessionRun } from '../../../sessionRunsOf';
import { aMountView } from '../../../testing/aMountView';
import { aSessionRun } from '../../../testing/aSessionRun';
import { BranchWorkRuns } from './index';

const SESSION = aSession({ id: NOW_SESSION });
const PAYMENTS = aProject({ name: 'payments-api' });
const DUP = aMountView({
  key: 'dup',
  sessionId: NOW_SESSION,
  projectId: PAYMENTS.id,
  projectName: 'payments-api',
  branch: 'fix/duplicate-credit',
});
const BRANCH = {
  mountId: DUP.id,
  projectId: PAYMENTS.id,
  projectName: 'payments-api',
  branch: DUP.branch,
  worktreePath: DUP.worktreePath,
};
const AT = brandId<IsoDateTime>({ value: '2026-11-07T10:00:00.000Z' });

const QUESTION: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'retries' }),
  sessionId: NOW_SESSION,
  createdByAgentId: brandId<AgentId>({ value: 'agent-northwind' }),
  text: 'Should a failed digest retry 3 times or 5?',
  suggestedAnswers: ['3 times', '5 times'],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: AT,
};

const LIVE = [
  aSessionRun({
    id: 'ledger-core',
    title: 'Tests for the batcher',
    startedAt: 2,
    branches: [BRANCH],
  }),
  aSessionRun({
    id: 'northwind',
    title: 'Retry the digest',
    dot: 'needsYou',
    stateWord: 'Needs you',
    startedAt: 1,
    branches: [BRANCH],
  }),
];
const FINISHED = [
  aSessionRun({
    id: 'notify-relay',
    title: 'Draft the template',
    dot: 'done',
    stateWord: 'Done',
    isFinished: true,
    branches: [BRANCH],
  }),
  aSessionRun({
    id: 'acme',
    title: 'Old archived run',
    isFinished: true,
    isArchived: true,
    branches: [BRANCH],
  }),
];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ currentWorkspaceId: SESSION.workspaceId, sessions: [SESSION] });
  useAppStore.getState().navigate({
    to: branchPlace({ sessionId: NOW_SESSION, mountPath: DUP.worktreePath, tab: 'work' }),
  });
});

afterEach(cleanup);

type RenderParams = {
  readonly runs?: ReadonlyArray<SessionRun>;
  readonly questions?: ReadonlyArray<OpenQuestion>;
};

const renderRuns = ({
  runs = [...LIVE, ...FINISHED],
  questions = [QUESTION],
}: RenderParams = {}) => {
  const group = branchGroupsOf({ runs, mounts: [] })[0];
  if (group === undefined) {
    throw new Error('no group');
  }
  return render(
    <ToastProvider>
      <BranchWorkRuns
        session={SESSION}
        group={group}
        questions={questions}
        onLeave={() => markBranchWorkReturn({ groupKey: group.key, mountPath: DUP.worktreePath })}
      />
    </ToastProvider>,
  );
};

const placeTargetOf = () => {
  const { place } = captureLocation({ state: useAppStore.getState() });
  return place.at === 'session' ? place.view.target : null;
};

describe('BranchWorkRuns', () => {
  it('lists the live runs as one list with no heading, no cost and no model', () => {
    renderRuns();

    const list = screen.getByRole('list', { name: 'Runs on this branch' });
    expect(within(list).getAllByRole('button', { name: /^Open / })).toHaveLength(2);
    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.queryByRole('button', { name: 'All runs' })).toBeNull();
    expect(screen.queryByText(/archived/i)).toBeNull();
    expect(screen.queryByText(/also on/i)).toBeNull();
  });

  it('reads a waiting run as the verb of its row with the question under the title', () => {
    renderRuns();

    const row = screen.getByRole('button', { name: /^Open Retry the digest/ });
    expect(row.closest('li')?.textContent).toContain('Should a failed digest retry 3 times or 5?');
    expect(row.closest('li')?.textContent).toContain('Needs you');
    within(row.closest('li') ?? document.body).getByRole('button', { name: 'Answer' });
  });

  it('opens the question to answer from the Answer verb', () => {
    renderRuns();

    fireEvent.click(screen.getByRole('button', { name: 'Answer' }));

    expect(placeTargetOf()).toMatchObject({ kind: 'question', questionId: QUESTION.id });
  });

  it('offers Review on a run that needs you with no question', () => {
    renderRuns({ questions: [] });

    expect(screen.queryByRole('button', { name: 'Answer' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));

    expect(placeTargetOf()).not.toMatchObject({ kind: 'question' });
  });

  it('folds the finished runs and leaves the archived ones out', () => {
    renderRuns();

    expect(screen.queryByRole('button', { name: /^Open Draft the template/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '1 finished' }));

    screen.getByRole('button', { name: /^Open Draft the template/ });
    expect(screen.queryByRole('button', { name: /^Open Old archived run/ })).toBeNull();
    screen.getByRole('button', { name: 'Hide finished' });
  });

  it('shows the finished run again on Back after it was opened from the finished fold', () => {
    renderRuns();
    fireEvent.click(screen.getByRole('button', { name: '1 finished' }));

    fireEvent.click(screen.getByRole('button', { name: /^Open Draft the template/ }));
    cleanup();
    useAppStore.getState().up();
    renderRuns();

    screen.getByRole('button', { name: /^Open Draft the template/ });
  });

  it('keeps the finished fold shut on a first visit', () => {
    renderRuns();

    expect(screen.queryByRole('button', { name: /^Open Draft the template/ })).toBeNull();
  });

  it('draws no fold when nothing finished', () => {
    renderRuns({ runs: LIVE });

    expect(screen.queryByRole('button', { name: /finished/ })).toBeNull();
  });
});
