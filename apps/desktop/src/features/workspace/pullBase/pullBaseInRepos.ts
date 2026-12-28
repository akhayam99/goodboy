import type { Project, ProjectId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { runWithLimit } from '../../../shared/utils/runWithLimit';
import { checkoutUpdateBase } from '../../../shared/lib/repo';
import { pullReasonOf } from './pullReasonOf';

export type PullOutcome =
  | {
      readonly kind: 'updated';
      readonly projectId: ProjectId;
      readonly name: string;
      readonly base: string;
      readonly checkoutBranch: string | null;
      readonly commits: number;
    }
  | {
      readonly kind: 'skipped' | 'failed';
      readonly projectId: ProjectId;
      readonly name: string;
      readonly reason: string;
      readonly gitWords: string | null;
      readonly isPassing: boolean;
    };

type OutcomeParams = {
  readonly outcome: PullOutcome;
};

type PullParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly onOutcome?: (params: OutcomeParams) => void;
};

const PULL_CONCURRENCY = 4;

export const pullBaseInRepos = async ({
  projects,
  onOutcome,
}: PullParams): Promise<ReadonlyArray<PullOutcome>> => {
  const outcomes = new Map<ProjectId, PullOutcome>();
  const settle = ({ outcome }: OutcomeParams): void => {
    outcomes.set(outcome.projectId, outcome);
    onOutcome?.({ outcome });
  };
  await runWithLimit({
    tasks: projects.map((project) => async () => {
      try {
        const result = await checkoutUpdateBase({
          checkoutPath: project.rootPath,
          baseBranch: project.baseBranch ?? null,
          workspaceId: project.workspaceId,
          projectId: project.id,
        });
        settle({
          outcome: {
            kind: 'updated',
            projectId: project.id,
            name: project.name,
            base: result.base,
            checkoutBranch: result.checkoutBranch,
            commits: result.commitsPulled,
          },
        });
      } catch (error) {
        const { text, gitWords, isPassing, isUnreached } = pullReasonOf({
          reason: formatError(error),
        });
        settle({
          outcome: {
            kind: isUnreached ? 'failed' : 'skipped',
            projectId: project.id,
            name: project.name,
            reason: text,
            gitWords,
            isPassing,
          },
        });
      }
    }),
    limit: PULL_CONCURRENCY,
  });
  return projects.flatMap((project) => outcomes.get(project.id) ?? []);
};
