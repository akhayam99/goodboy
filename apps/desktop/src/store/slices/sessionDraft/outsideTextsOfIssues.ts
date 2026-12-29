import type { IssueCandidate } from '../../../features/integrations/fetchIssueCandidates';
import { issueGoalOf } from '../../../features/session/issueGoalOf';
import { taskSourceOf } from '../../runtime/outsideText/taskSourceOf';
import type { OutsideText } from '../../runtime/outsideText/types';

type Params = {
  readonly issues: ReadonlyArray<IssueCandidate>;
};

export const outsideTextsOfIssues = ({ issues }: Params): ReadonlyArray<OutsideText> =>
  issues.map((candidate) => ({
    source: taskSourceOf({ identifier: candidate.identifier }),
    text: `${issueGoalOf({ candidate })}\n${candidate.title}`,
  }));
