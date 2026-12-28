import { untrustedBlock } from '@goodboy/core/untrustedBlock';

type Params = {
  readonly branch: string;
  readonly output: string;
};

const OUTPUT_LIMIT = 6000;

export const commitFixBrief = ({ branch, output }: Params): string => {
  const trimmed = output.trim();
  const shown = trimmed.length > OUTPUT_LIMIT ? trimmed.slice(-OUTPUT_LIMIT) : trimmed;
  return [
    `A commit on ${branch} was refused. Fix the cause in this worktree so the commit can go through.`,
    '',
    untrustedBlock({ source: 'the commit output', text: shown === '' ? '(no output)' : shown }),
    '',
    'If a hook stopped it (pre-commit, commitlint, lint, tests), fix what it reports in the files.',
    'Never skip a hook: no --no-verify, no disabled check, no edited hook config. If dependencies are missing or stale, install them in this worktree with its package manager.',
    'Never run git commit, git add or git push yourself. The person commits when you finish.',
    'End with one line saying what you changed.',
  ].join('\n');
};
