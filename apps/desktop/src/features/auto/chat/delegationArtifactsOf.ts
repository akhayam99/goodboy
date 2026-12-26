import { levelGateOf } from '@goodboy/core/auto';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { artifactLinksOf, type ArtifactLinkModel } from './artifactLinksOf';

type Params = {
  readonly view: AutoTreeView;
  readonly delegationId: string;
};

type ViewParams = Pick<Params, 'view'>;

const NONE: ReadonlyArray<ArtifactLinkModel> = [];

const isPlanFreeOf = ({ view }: ViewParams): boolean =>
  view.level !== undefined &&
  levelGateOf({ level: view.level, decision: { kind: 'permission', action: 'approvePlan' } }) ===
    'free';

export const delegationArtifactsOf = ({
  view,
  delegationId,
}: Params): ReadonlyArray<ArtifactLinkModel> => {
  const delivered = view.deliveredResults.filter((result) => result.delegationId === delegationId);
  const latest = delivered[delivered.length - 1];
  if (latest === undefined || latest.artifacts.length === 0) {
    return NONE;
  }
  const isPlanLinked = isPlanFreeOf({ view });
  return artifactLinksOf({ view, artifacts: latest.artifacts }).filter(
    (link) => link.kind !== 'plan' || isPlanLinked,
  );
};
