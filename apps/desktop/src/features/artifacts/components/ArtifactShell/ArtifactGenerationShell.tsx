import { useMemo } from 'react';
import { SectionHeader, PaneShell } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useSessionOpenQuestions } from '../../../../store';
import { OpenQuestionCluster } from '../../../chat/components/ChatView/OpenQuestionCluster';
import type { ArtifactGeneration } from '../../artifactCollection';
import { ArtifactScouts } from '../ArtifactStudio/ArtifactScouts';
import { PageHeadFill, useIsHeadFramed } from '../../../session/pageHeadSurfaces';
import { ArtifactFollowButton } from './ArtifactFollowButton';
import { ArtifactShellActions } from './ArtifactShellActions';
import { ArtifactShellHeader } from './ArtifactShellHeader';
import { ArtifactShellMeta } from './ArtifactShellMeta';

type Props = {
  readonly sessionId: SessionId;
  readonly generation: ArtifactGeneration;
};

const WRITING_SENTENCE = 'Still writing. It opens here when the agent is done.';

export const ArtifactGenerationShell = ({ sessionId, generation }: Props) => {
  const isFramed = useIsHeadFramed();
  const sessionQuestions = useSessionOpenQuestions(sessionId);
  const questions = useMemo(
    () =>
      sessionQuestions.filter(
        (question) =>
          question.status === 'open' && question.createdByAgentId === generation.agentId,
      ),
    [sessionQuestions, generation.agentId],
  );

  const head = (
    <ArtifactShellHeader
      title={generation.title}
      actions={
        <span className="flex min-w-0 shrink-0 items-center gap-2">
          {generation.state === 'generating' ? (
            <ArtifactFollowButton sessionId={sessionId} agentId={generation.agentId} />
          ) : null}
          <ArtifactShellActions
            target={{
              kind: 'artifact',
              sessionId,
              subject: { kind: 'generation', generation },
            }}
          />
        </span>
      }
      meta={<ArtifactShellMeta kind={generation.kind} state={null} at={generation.startedAt} />}
    />
  );

  return (
    <PaneShell page={generation.kind} {...(isFramed ? {} : { header: head })}>
      <PageHeadFill>{head}</PageHeadFill>
      <div data-testid="artifact-run-detail" className="flex min-w-0 flex-col gap-section">
        {questions.length > 0 ? (
          <div data-testid="artifact-run-questions" className="flex min-w-0 flex-col gap-2">
            <SectionHeader label="Answer this before it can produce" />
            <OpenQuestionCluster questions={questions} sessionId={sessionId} />
          </div>
        ) : null}
        {generation.state === 'generating' ? (
          <p data-testid="artifact-writing" className="text-body text-muted-foreground">
            {WRITING_SENTENCE}
          </p>
        ) : null}
        <div className="flex min-w-0 flex-col gap-2">
          <SectionHeader label="Agents on this run" />
          <ArtifactScouts
            sessionId={sessionId}
            agentId={generation.agentId}
            emptyLine="no scout ran for this one, the agent writes it from the session alone"
          />
        </div>
      </div>
    </PaneShell>
  );
};
