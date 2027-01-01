import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inspectRepoTrust } from './inspectRepoTrust';
import { readTurnTrustNotes } from './readTurnTrustNotes';
import type { RepoInspection } from './types';

vi.mock('./inspectRepoTrust', () => ({ inspectRepoTrust: vi.fn() }));

const PLAIN: RepoInspection = {
  repoKey: 'ledger-core',
  state: 'none',
  files: [],
  digest: null,
  digestBeforeSkills: null,
  isOutside: false,
  isTextHeld: false,
  hasHeldSkills: false,
  hasHeldAgents: false,
};

const WORKING_DIR = '/mock/ledger-core';
const OTHER = '/mock/notify-relay';

type FoldersParams = {
  readonly own?: Partial<RepoInspection>;
  readonly other?: Partial<RepoInspection>;
};

const foldersAre = ({ own, other }: FoldersParams) => {
  vi.mocked(inspectRepoTrust).mockImplementation(async ({ path }) => ({
    ...PLAIN,
    ...(path === OTHER ? other : own),
  }));
};

const notesFor = (provider: 'anthropic' | 'cursor') =>
  readTurnTrustNotes({
    provider,
    workingDir: WORKING_DIR,
    otherFolders: [WORKING_DIR, OTHER, OTHER],
  });

describe('readTurnTrustNotes', () => {
  beforeEach(() => {
    vi.mocked(inspectRepoTrust).mockReset();
  });

  it('says nothing while every folder loads', async () => {
    foldersAre({});

    expect(await notesFor('anthropic')).toEqual([]);
  });

  it('says why skills and subagents are off when another folder holds them back', async () => {
    foldersAre({ other: { state: 'ask', hasHeldSkills: true, hasHeldAgents: true } });

    expect(await notesFor('anthropic')).toEqual([
      "This turn also works in notify-relay, whose skills and subagents aren't trusted, so skills and subagents are off for the whole turn. Trust it in Workspace, Rules, to use them.",
    ]);
    expect(await notesFor('cursor')).toEqual([]);
  });

  it('offers no trust for another folder with code from outside', async () => {
    foldersAre({ other: { state: 'fork', isOutside: true, hasHeldSkills: true } });

    expect(await notesFor('anthropic')).toEqual([
      "This turn also works in notify-relay, whose skills aren't trusted, so skills are off for the whole turn.",
    ]);
  });

  it('names the texts held back only for a provider that holds them back', async () => {
    foldersAre({ own: { isOutside: true, isTextHeld: true } });

    expect(await notesFor('anthropic')).toHaveLength(1);
    expect(await notesFor('cursor')).toEqual([]);
  });

  it('lets the turn go on when a folder can not be looked at', async () => {
    vi.mocked(inspectRepoTrust).mockRejectedValue(new Error('git is busy'));

    expect(await notesFor('anthropic')).toEqual([]);
  });
});
