import { ARTIFACT_KIND_MARKER_LABEL } from '../../artifactPresentation';
import type { ArtifactKind } from '@goodboy/types';
import { RelativeTime } from '../../../../shared/components/RelativeTime';
import { formatDateTime } from '../../../../shared/utils/time/formatDateTime';
import type { ArtifactState } from '../../artifactStateOf';
import { artifactLineOf } from './artifactLineOf';

type Props = {
  readonly kind: ArtifactKind;
  readonly state: ArtifactState | null;
  readonly at: string | null;
};

export const ArtifactShellMeta = ({ kind, state, at }: Props) => (
  <span data-testid="artifact-shell-meta">
    {artifactLineOf({ kind: ARTIFACT_KIND_MARKER_LABEL[kind], state })}
    {at === null ? null : (
      <>
        {' · '}
        <RelativeTime iso={at} title={formatDateTime({ at, hasYear: true })} />
      </>
    )}
  </span>
);
