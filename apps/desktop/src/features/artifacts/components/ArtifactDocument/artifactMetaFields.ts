import type { ArtifactKind, SessionArtifact } from '@goodboy/types';
import { reportTypeLabelOf } from '../../../reports/reportTypes';
import { formatDate } from '../../../../shared/utils/time/formatDate';

const KIND_LABEL: Readonly<Record<Exclude<ArtifactKind, 'report'>, string>> = {
  plan: 'Plan',
  wireframe: 'Wireframe',
};

export type ArtifactDocumentMeta = Readonly<{
  eyebrowLabel: string;
  dateLabel: string;
}>;

type Params = {
  readonly artifact: SessionArtifact;
};

const kindLabelOf = ({ artifact }: Params): string =>
  artifact.kind === 'report'
    ? reportTypeLabelOf({ value: artifact.metadata.reportType })
    : KIND_LABEL[artifact.kind];

export const artifactMetaFields = ({ artifact }: Params): ArtifactDocumentMeta => ({
  eyebrowLabel: kindLabelOf({ artifact }),
  dateLabel: formatDate({ at: artifact.createdAt }),
});
