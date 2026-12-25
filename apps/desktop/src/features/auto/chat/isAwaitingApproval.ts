import type { ArtifactApprovalView } from './artifactApprovalOf';
import type { ArtifactLinkModel } from './artifactLinksOf';

type Params = {
  readonly link: ArtifactLinkModel;
};

const WAITING_STATES: ReadonlySet<ArtifactApprovalView['state']> = new Set([
  'needs_approval',
  'reading',
  'revising',
]);

export const isAwaitingApproval = ({ link }: Params): boolean =>
  link.approval !== null && WAITING_STATES.has(link.approval.state);
