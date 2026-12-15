import type { AgentKind } from '../../session/agent-kind';
import type { MentionCandidate } from './MentionCandidate';

type Params = {
  readonly kind: AgentKind;
  readonly candidates: ReadonlyArray<MentionCandidate>;
};

export const mentionTargetOf = ({ kind, candidates }: Params): MentionCandidate | null => {
  const ofKind = candidates.filter((candidate) => candidate.kind === kind);
  const running = ofKind.filter((candidate) => candidate.isRunning);
  if (running.length === 1) {
    return running[0] ?? null;
  }
  if (running.length === 0 && ofKind.length === 1) {
    return ofKind[0] ?? null;
  }
  return null;
};
