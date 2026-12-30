// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type {
  IsoDateTime,
  MountId,
  ProjectId,
  PullRequestState,
  Session,
  SessionId,
  SessionProjectMount,
} from '@goodboy/types';
import { aProject, aSession } from '@goodboy/types/testing';
import { brandedId } from '../../../history/testing/brandedId';
import { ReportedError } from '../../../../store/slices/notifications/reportedError';
import type { MergeTrain } from '../../../../store/slices/pr-series/mergeTrain';
import type { StartMergeTrainParams } from '../../../../store/slices/pr-series/startMergeTrain';
import type { MountGithubState } from '../../../../store/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { MergeInOrder } from '.';

const PROJECT_ID = brandedId<ProjectId>({ value: 'project-notify-relay' });
const UPDATED_AT = brandedId<IsoDateTime>({ value: '2026-11-20T09:00:00.000Z' });

type Car = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly number: number;
  readonly branch: string;
};

const CARS: ReadonlyArray<Car> = [
  {
    sessionId: brandedId<SessionId>({ value: 'session-retry-budget' }),
    mountId: brandedId<MountId>({ value: 'mount-76' }),
    number: 76,
    branch: 'hl/retry-budget',
  },
  {
    sessionId: brandedId<SessionId>({ value: 'session-tenant-backoff' }),
    mountId: brandedId<MountId>({ value: 'mount-305' }),
    number: 305,
    branch: 'hl/tenant-backoff',
  },
];

type CarParams = {
  readonly car: Car;
};

const pullRequestOf = ({ car }: CarParams): PullRequestState => ({
  number: car.number,
  title: `Pull request ${car.number}`,
  url: `https://example.invalid/harborline/notify-relay/pull/${car.number}`,
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: car.branch,
  isDraft: false,
  reviewDecision: 'approved',
  body: '',
  updatedAt: UPDATED_AT,
});

const GITHUB_REST = {
  linkedIssues: [],
  fetchedAt: UPDATED_AT,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
};

const mountOf = ({ car }: CarParams): SessionProjectMount => ({
  mountId: car.mountId,
  sessionId: car.sessionId,
  projectId: PROJECT_ID,
  mountName: 'notify-relay',
  worktreePath: `/work/notify-relay/${car.number}`,
  lastWorktreePath: null,
  repoRoot: '/work/notify-relay',
  branch: car.branch,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

const githubOf = ({ car }: CarParams): MountGithubState => ({
  ...GITHUB_REST,
  mountId: car.mountId,
  projectId: PROJECT_ID,
  revision: 1,
  repository: null,
  host: null,
  branch: car.branch,
  prs: [],
  links: [],
  pr: pullRequestOf({ car }),
});

const RUNNING_TRAIN: MergeTrain = {
  id: 'train-1',
  method: 'squash',
  index: 1,
  step: 'waiting',
  hasUpdated: true,
  merged: 1,
  isStopRequested: false,
  outcome: null,
  cars: CARS.map((car) => ({
    sessionId: car.sessionId,
    mountId: car.mountId,
    prNumber: car.number,
    repo: 'notify-relay',
    base: 'main',
  })),
};

const sessions: ReadonlyArray<Session> = CARS.map((car) => aSession({ id: car.sessionId }));

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    sessions: [...sessions],
    projects: [aProject({ id: PROJECT_ID, name: 'notify-relay' })],
    sessionProjectMounts: Object.fromEntries(
      CARS.map((car) => [car.sessionId, [mountOf({ car })]]),
    ),
    mountGithub: Object.fromEntries(CARS.map((car) => [car.mountId, githubOf({ car })])),
    sessionGithub: Object.fromEntries(
      CARS.map((car) => [car.sessionId, { ...GITHUB_REST, pr: pullRequestOf({ car }) }]),
    ),
    mergeTrain: null,
  });
});

afterEach(cleanup);

describe('the merge in order control of the In review lane', () => {
  it('offers Merge 2 in order and starts the train with both pull requests', async () => {
    const start = vi.fn<(params: StartMergeTrainParams) => Promise<{ kind: 'busy' }>>(async () => ({
      kind: 'busy',
    }));
    act(() => {
      useAppStore.setState({ startMergeTrain: start });
    });
    render(<MergeInOrder sessions={sessions} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Merge 2 in order' }));

    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(start.mock.calls[0]?.[0]).toMatchObject({
      method: 'squash',
      cars: expect.arrayContaining([
        expect.objectContaining({ prNumber: 305 }),
        expect.objectContaining({ prNumber: 76 }),
      ]),
    });
  });

  it.each([
    {
      name: 'a failure nobody told',
      error: new Error('offline'),
      told: ["Couldn't merge in order"],
    },
    { name: 'a failure already told', error: new ReportedError('not loaded'), told: [] },
  ])('tells $name once', async ({ error, told }) => {
    const start = vi.fn(async () => {
      throw error;
    });
    const reportError = vi.fn();
    act(() => {
      useAppStore.setState({ startMergeTrain: start, reportError });
    });
    render(<MergeInOrder sessions={sessions} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Merge 2 in order' }));

    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    await act(async () => {
      await Promise.resolve();
    });
    expect(reportError.mock.calls.map(([report]) => report.title)).toEqual(told);
  });

  it('shows a running train as one line and stops it after the current one', async () => {
    const stop = vi.fn();
    act(() => {
      useAppStore.setState({ mergeTrain: RUNNING_TRAIN, stopMergeTrainAfterThis: stop });
    });
    render(<MergeInOrder sessions={sessions} />);

    await screen.findByText('Updating #305 on main · checks running');
    expect(screen.queryByRole('button', { name: 'Merge 2 in order' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Stop after this one' }));

    expect(stop).toHaveBeenCalledTimes(1);
  });
});
