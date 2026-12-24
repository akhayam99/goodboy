import { MetaRow, SectionHeader } from '@goodboy/ui';
import type { Agent, ArtifactId, SessionArtifact, SessionId } from '@goodboy/types';
import { useAppStore, agentPlace } from '../../../../store';
import { useAgentRouting } from '../../../../shared/hooks/useAgentRouting';
import { providerIdOf } from '../../../../shared/utils/providerIdOf';
import { modelLabel } from '../../../chat/utils/chat-constants';
import { formatDateTime } from '../../../../shared/utils/time/formatDateTime';
import { ARTIFACT_KIND_MARKER_LABEL } from '../../artifactPresentation';
import { ArtifactBuiltFrom } from '../ArtifactStudio/ArtifactBuiltFrom';
import { ArtifactReportProvenance } from '../ArtifactStudio/ArtifactReportProvenance';
import { ArtifactScouts } from '../ArtifactStudio/ArtifactScouts';
import { ArtifactWireframeProvenance } from '../ArtifactStudio/ArtifactWireframeProvenance';
import { useArtifactSavedCopy } from '../../hooks/useArtifactSavedCopy';
import { openArtifactPage } from '../../openArtifactPage';
import { ArtifactPlanRuns } from './ArtifactPlanRuns';
import { ArtifactRevisionsSection } from './ArtifactRevisionsSection';
import { ArtifactSavedCopy } from './ArtifactSavedCopy';

type Props = {
  readonly sessionId: SessionId;
  readonly artifact: SessionArtifact;
  readonly agents: ReadonlyArray<Agent>;
  readonly artifacts: ReadonlyArray<SessionArtifact>;
};

export const ArtifactShellDetails = ({ sessionId, artifact, agents, artifacts }: Props) => {
  const navigate = useAppStore((s) => s.navigate);
  const creator = agents.find((agent) => agent.id === artifact.agentId) ?? null;
  const routing = useAgentRouting({ agent: creator });
  const model = routing?.model ?? null;
  const openArtifact = (artifactId: ArtifactId) => openArtifactPage({ sessionId, artifactId });
  const savedCopy = useArtifactSavedCopy({ sessionId, artifact });

  return (
    <div data-testid="artifact-details" className="flex min-w-0 flex-col gap-section">
      <section aria-label="Made by" className="flex min-w-0 flex-col gap-2">
        <SectionHeader label="Made by" />
        <MetaRow
          items={[
            creator === null ? (
              <span key="creator">A removed agent</span>
            ) : (
              <button
                key="creator"
                type="button"
                data-testid="artifact-details-creator"
                onClick={() => navigate({ to: agentPlace({ sessionId, agentId: creator.id }) })}
                className="min-w-0 truncate text-foreground underline-offset-2 hover:underline"
              >
                {creator.name}
              </button>
            ),
            model === null ? null : (
              <span key="model">
                {modelLabel(model, providerIdOf({ value: routing?.provider ?? null }))}
              </span>
            ),
            <span key="kind">{ARTIFACT_KIND_MARKER_LABEL[artifact.kind]}</span>,
            artifact.workflowRunId === null ? null : <span key="scope">From a run</span>,
            <span key="revision">v{artifact.revision}</span>,
            <span key="created" className="tabular-nums">
              {formatDateTime({ at: artifact.createdAt })}
            </span>,
          ]}
        />
      </section>
      {artifact.kind === 'plan' ? (
        <ArtifactPlanRuns sessionId={sessionId} planId={artifact.id} agents={agents} />
      ) : null}
      {artifact.kind === 'report' ? (
        <ArtifactReportProvenance
          sessionId={sessionId}
          artifact={artifact}
          agents={agents}
          artifacts={artifacts}
          onSelectArtifact={openArtifact}
        />
      ) : null}
      {artifact.kind === 'wireframe' ? <ArtifactWireframeProvenance artifact={artifact} /> : null}
      <section aria-label="Scouts" className="flex min-w-0 flex-col gap-2">
        <SectionHeader label="Scouts" />
        <ArtifactScouts
          sessionId={sessionId}
          agentId={artifact.agentId}
          emptyLine="no scout read a repository for this one"
        />
      </section>
      <ArtifactBuiltFrom artifact={artifact} />
      <ArtifactRevisionsSection
        sessionId={sessionId}
        artifact={artifact}
        creatorName={creator?.name ?? null}
      />
      <ArtifactSavedCopy savedCopy={savedCopy} />
    </div>
  );
};
