import type { AgentId, Session } from '@goodboy/types';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { approvedPlanLabelOf } from '../../plan/approvedPlanReply';
import { AutoWorkTime } from '../AutoWorkTime';
import type { DelegationBatchModel } from '../batchesOf';
import { AutoTrace } from './AutoTrace';
import type { TraceModel } from './traceTypes';

type Params = {
  readonly session: Session;
  readonly view: AutoTreeView;
  readonly trace: TraceModel;
  readonly first: DelegationBatchModel;
  readonly onOpenChild: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

export const traceInsertionOf = ({
  session,
  view,
  trace,
  first,
  onOpenChild,
  onOpenArtifact,
}: Params): TranscriptInsertion => ({
  key: `auto-trace-${view.tree.id}`,
  beforeMs: first.beforeMs,
  claimsReply: ({ text }) => approvedPlanLabelOf({ text }) !== null,
  node: ({ replies }) => (
    <AutoWorkTime session={session}>
      <AutoTrace
        sessionId={session.id}
        view={view}
        trace={trace}
        replies={replies}
        onOpenChild={onOpenChild}
        onOpenArtifact={onOpenArtifact}
      />
    </AutoWorkTime>
  ),
});
