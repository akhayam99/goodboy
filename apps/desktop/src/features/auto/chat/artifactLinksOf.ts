import type { AutoDeliveredArtifact, AutoTreeView } from '../../../store/slices/auto-view/state';
import { planLineOf } from '../planLineOf';
import type { ArtifactApprovalView } from './artifactApprovalOf';
import { artifactLeadOf } from './artifactLeadOf';
import { planApprovalInViewOf } from './planApprovalInViewOf';

export type ArtifactReplacement = Readonly<{
  artifactId: string;
  version: number;
}>;

export type ArtifactLinkModel = Readonly<{
  artifactId: string;
  kind: string;
  kindLabel: string;
  title: string;
  revision: number | null;
  lead: string | null;
  approval: ArtifactApprovalView | null;
  replacedBy: ArtifactReplacement | null;
}>;

const KIND_LABEL: ReadonlyMap<string, string> = new Map([
  ['plan', 'Plan'],
  ['report', 'Report'],
  ['wireframe', 'Wireframe'],
]);

type Params = {
  readonly view: AutoTreeView;
  readonly artifacts: ReadonlyArray<AutoDeliveredArtifact>;
};

type ReplacementParams = {
  readonly view: AutoTreeView;
  readonly artifact: AutoDeliveredArtifact;
  readonly liveRevision: number | null;
};

const replacementOf = ({
  view,
  artifact,
  liveRevision,
}: ReplacementParams): ArtifactReplacement | null => {
  if (artifact.kind !== 'plan') {
    return null;
  }
  const line = planLineOf({ view });
  const own = line.find((entry) => entry.row.artifact.artifactId === artifact.artifactId);
  if (own?.isSuperseded === true) {
    const latest = line.find((entry) => !entry.isSuperseded && entry.row.status === 'active');
    return latest === undefined
      ? null
      : { artifactId: latest.row.artifact.artifactId, version: latest.version };
  }
  if (liveRevision !== null && artifact.revision !== null && artifact.revision < liveRevision) {
    return { artifactId: artifact.artifactId, version: own?.version ?? liveRevision };
  }
  return null;
};

export const artifactLinksOf = ({ view, artifacts }: Params): ReadonlyArray<ArtifactLinkModel> =>
  artifacts.map((artifact): ArtifactLinkModel => {
    const row = view.artifacts.find(
      (candidate) => candidate.artifact.artifactId === artifact.artifactId,
    );
    return {
      artifactId: artifact.artifactId,
      kind: artifact.kind,
      kindLabel: KIND_LABEL.get(artifact.kind) ?? 'Artifact',
      title: row?.title ?? artifact.title,
      revision: row?.revision ?? artifact.revision,
      lead:
        row === undefined
          ? null
          : artifactLeadOf({ kind: artifact.kind, sourceText: row.sourceText }),
      approval: row === undefined ? null : planApprovalInViewOf({ view, row }),
      replacedBy: replacementOf({ view, artifact, liveRevision: row?.revision ?? null }),
    };
  });
