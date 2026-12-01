import type { IssueCandidate } from '../../../integrations/fetchIssueCandidates';
import { issueGoalOf } from '../../../session/issueGoalOf';

type Params = {
  readonly goal: string;
  readonly picked: IssueCandidate | null;
  readonly issue: IssueCandidate;
};

export type PickedIssuePatch = {
  readonly pickedIssues: ReadonlyArray<IssueCandidate>;
  readonly workflowGoal: string;
};

export const pickedIssuePatchOf = ({ goal, picked, issue }: Params): PickedIssuePatch => {
  const isOwnGoal =
    goal.trim() === '' || (picked !== null && goal === issueGoalOf({ candidate: picked }));
  if (picked !== null && picked.externalId === issue.externalId) {
    return { pickedIssues: [], workflowGoal: isOwnGoal ? '' : goal };
  }
  return {
    pickedIssues: [issue],
    workflowGoal: isOwnGoal ? issueGoalOf({ candidate: issue }) : goal,
  };
};
