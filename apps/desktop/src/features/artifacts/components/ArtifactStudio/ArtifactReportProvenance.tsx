import { useMemo } from 'react';
import type {
  Agent,
  AgentId,
  ArtifactId,
  ReportArtifact,
  SessionArtifact,
  SessionId,
} from '@goodboy/types';
import { useAppStore, agentPlace } from '../../../../store';
import { collectReportSourceLinks } from '../../../reports/reportSourceLinks';
import { reportTypeLabelOf } from '../../../reports/reportTypes';
import { ReportProvenanceRow } from '../../../reports/components/ReportStudio/ReportProvenanceRow';

type Props = {
  readonly sessionId: SessionId;
  readonly artifact: ReportArtifact;
  readonly agents: ReadonlyArray<Agent>;
  readonly artifacts: ReadonlyArray<SessionArtifact>;
  readonly onSelectArtifact: (artifactId: ArtifactId) => void;
};

export const ArtifactReportProvenance = ({
  sessionId,
  artifact,
  agents,
  artifacts,
  onSelectArtifact,
}: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const links = useMemo(
    () =>
      collectReportSourceLinks({
        sourceText: artifact.sourceText,
        agents,
        artifacts,
        excludeArtifactId: artifact.id,
      }),
    [agents, artifacts, artifact.id, artifact.sourceText],
  );
  return (
    <ReportProvenanceRow
      reportType={reportTypeLabelOf({ value: artifact.metadata.reportType })}
      links={links}
      onOpenAgent={(agentId: AgentId) => navigate({ to: agentPlace({ sessionId, agentId }) })}
      onOpenArtifact={onSelectArtifact}
    />
  );
};
