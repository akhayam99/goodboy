import type { PickRowItem } from '../../../shared/components/PickRows/pickRowItem';
import { integrationLabel } from '../../../shared/utils/integrationLabel';
import type { IssueCandidate } from '../../integrations/fetchIssueCandidates';
import { EXPLAIN_ID } from './explainId';

type Params = {
  readonly issues: ReadonlyArray<IssueCandidate>;
  readonly folderName: string;
};

export const taskItemsOf = ({ issues, folderName }: Params): ReadonlyArray<PickRowItem> => [
  ...issues.map((issue) => ({
    id: `${issue.provider}:${issue.externalId}`,
    title: issue.title,
    detail: `${issue.identifier}, ${integrationLabel({ provider: issue.provider })}, yours`,
  })),
  {
    id: EXPLAIN_ID,
    title: `Explain how ${folderName} works`,
    detail: 'A good first one. It changes nothing.',
  },
];
