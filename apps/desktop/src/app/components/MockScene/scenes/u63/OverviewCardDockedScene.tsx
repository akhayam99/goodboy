import { brandId, type MountId, type PrCheckRun, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { MountsScene } from '../MountsScene';
import { mockSceneIpc } from '../mockSceneIpc';

const SESSION_ID = brandId<SessionId>({ value: 'mock-session-mount-rows' });
const POSTINGS_MOUNT = brandId<MountId>({ value: 'mock-mount-ledger-postings' });
const PR_NUMBER = 418;

const CHECKS: ReadonlyArray<PrCheckRun> = [
  { name: 'build', conclusion: 'success', detailsUrl: null, durationMs: 94_000 },
  { name: 'unit tests', conclusion: 'success', detailsUrl: null, durationMs: 212_000 },
  { name: 'integration tests', conclusion: 'pending', detailsUrl: null, durationMs: null },
];

const FILES = [
  { path: 'src/ledger/postings.ts', additions: 120, deletions: 20 },
  { path: 'src/ledger/settlement.ts', additions: 45, deletions: 12 },
  { path: 'src/ledger/postings.test.ts', additions: 22, deletions: 10 },
].map((file) => ({
  ...file,
  oldPath: null,
  status: 'modified',
  isBinary: false,
  isUntracked: false,
}));

const STATUS = {
  branch: 'fix/ledger-reconciliation-idempotent-postings',
  head: null,
  headSubject: 'Make ledger postings idempotent',
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  mainDistance: { kind: 'known', ahead: 3, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 0, changed: 0 },
  upstream: 'origin/fix/ledger-reconciliation-idempotent-postings',
  inProgress: null,
};

const seedDockedCard = (): void => {
  mockSceneIpc((command) => {
    if (command === 'worktree_diff_files') {
      return FILES;
    }
    if (command === 'worktree_status') {
      return STATUS;
    }
    if (command === 'worktree_diff') {
      return '';
    }
    return undefined;
  });
  useAppStore.setState((state) => {
    const entry = state.mountGithub[POSTINGS_MOUNT];
    if (entry === undefined) {
      return {};
    }
    return {
      mountGithub: {
        ...state.mountGithub,
        [POSTINGS_MOUNT]: {
          ...entry,
          detail: {
            prNumber: PR_NUMBER,
            comments: [],
            reviews: [],
            reviewRequests: [],
            checks: CHECKS,
          },
          detailFetchedAt: entry.fetchedAt,
        },
      },
    };
  });
  useAppStore.getState().openDrawer({
    kind: 'pull-request',
    sessionId: SESSION_ID,
    payload: { mountId: POSTINGS_MOUNT },
  });
};

export const OverviewCardDockedScene = () => (
  <MountsScene variant="full" onSeeded={seedDockedCard} />
);
