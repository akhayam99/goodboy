import type { BranchCommit } from '@goodboy/types';
import type { StoryBranchPhase } from '../../scenes/story/storyBranchPhase';

type Params = {
  readonly phase: StoryBranchPhase;
};

const HOUR_S = 3600;

const REVIEWED = [
  { sha: 'a41c9e2b7d3', subject: 'Return the original credit for a repeated webhook' },
  { sha: '91d0b7e64fa', subject: 'Test one event that arrives three times' },
  { sha: '5be02d71c94', subject: 'Store the event id with each credit' },
] as const;

const FIX = {
  sha: 'c7d20f4e915',
  subject: 'Test a worker that restarts between deliveries',
} as const;

export const storyCommitsOf = ({ phase }: Params): ReadonlyArray<BranchCommit> => {
  const now = Math.floor(Date.now() / 1000);
  const shown = phase === 'asked' ? REVIEWED : [FIX, ...REVIEWED];
  return shown.map(({ sha, subject }, index) => ({
    sha,
    shortSha: sha.slice(0, 7),
    subject,
    author: sha === FIX.sha ? 'Implementer' : 'dana-r',
    timestamp: now - index * HOUR_S,
    pushed: sha !== FIX.sha || phase !== 'fixed',
    parentSha: shown[index + 1]?.sha ?? null,
  }));
};
