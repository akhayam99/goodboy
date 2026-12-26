import { invokeCommand } from '../../shared/lib/invokeCommand';

type Params = {
  readonly worktreePath: string;
  readonly candidateIds: ReadonlyArray<string>;
};

export type CandidateLanding = 'files' | 'commit';

export const candidateLandings = ({
  worktreePath,
  candidateIds,
}: Params): Promise<Readonly<Record<string, CandidateLanding>>> =>
  invokeCommand<Readonly<Record<string, CandidateLanding>>>('worktree_candidate_landings', {
    worktreePath,
    candidateIds,
  });
