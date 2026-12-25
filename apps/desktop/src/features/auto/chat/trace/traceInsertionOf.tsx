import type { AgentId, Session } from '@goodboy/types';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { approvedPlanLabelOf } from '../../plan/approvedPlanReply';
import { AutoWorkTime } from '../AutoWorkTime';
import { AutoTrace } from './AutoTrace';
import type { TraceSegment } from './traceTypes';

type Params = {
  readonly session: Session;
  readonly view: AutoTreeView;
  readonly segment: TraceSegment;
  readonly beforeMs: number | null;
  readonly isLatest: boolean;
  readonly onOpenChild: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

export const traceInsertionOf = ({
  session,
  view,
  segment,
  beforeMs,
  isLatest,
  onOpenChild,
  onOpenArtifact,
}: Params): TranscriptInsertion => ({
  key: `auto-${segment.key}`,
  beforeMs,
  claimsReply: ({ text }) => approvedPlanLabelOf({ text }) !== null,
  node: ({ replies }) => (
    <AutoWorkTime session={session}>
      <AutoTrace
        sessionId={session.id}
        view={view}
        trace={segment.model}
        segmentKey={segment.key}
        isLatest={isLatest}
        replies={replies}
        onOpenChild={onOpenChild}
        onOpenArtifact={onOpenArtifact}
      />
    </AutoWorkTime>
  ),
});
