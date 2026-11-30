import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { artifactLinksOf, type ArtifactLinkModel } from './artifactLinksOf';
import { isAwaitingApproval } from './isAwaitingApproval';

type Params = {
  readonly view: AutoTreeView;
  readonly delegationId: string;
};

const NONE: ReadonlyArray<ArtifactLinkModel> = [];

export const delegationArtifactsOf = ({
  view,
  delegationId,
}: Params): ReadonlyArray<ArtifactLinkModel> => {
  const delivered = view.deliveredResults.filter((result) => result.delegationId === delegationId);
  const latest = delivered[delivered.length - 1];
  if (latest === undefined || latest.artifacts.length === 0) {
    return NONE;
  }
  return artifactLinksOf({ view, artifacts: latest.artifacts }).filter(
    (link) => !isAwaitingApproval({ link }),
  );
};
