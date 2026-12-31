import type { BugFinding } from './bugLookTypes';

type Params = Pick<BugFinding, 'branches'>;

export const bugBranchesLineOf = ({ branches }: Params): string =>
  branches.map(({ project, branch }) => `${project} on ${branch}`).join(', ');
