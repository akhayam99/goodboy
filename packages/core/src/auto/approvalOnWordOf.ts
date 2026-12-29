import type { StoredUserOrigin } from './outboxPayload';

export type ApprovalMessageFact = Readonly<{
  id: string;
  kind: string;
  origin: StoredUserOrigin;
  hasOwnWords: boolean;
  createdAt: number;
  acceptedRunId: string | null;
}>;

export type ApprovalPlanFact = Readonly<{
  artifactId: string;
  revision: number;
  readyAt: number;
  status: string;
}>;

export type ApprovalOnWordRefusal =
  | 'unknown_plan'
  | 'stale_revision'
  | 'no_message'
  | 'not_owner_message'
  | 'older_than_revision'
  | 'not_latest_message'
  | 'not_read_yet';

export type ApprovalOnWordOutcome =
  Readonly<{ kind: 'ok' }> | Readonly<{ kind: 'refused'; reason: ApprovalOnWordRefusal }>;

type Params = {
  readonly artifactId: string;
  readonly revision: number;
  readonly messageId: string;
  readonly plan: ApprovalPlanFact | null;
  readonly messages: ReadonlyArray<ApprovalMessageFact>;
};

type MessageParams = {
  readonly message: ApprovalMessageFact;
};

const isOwnerMessage = ({ message }: MessageParams): boolean =>
  message.kind === 'user' && message.origin === 'operator' && message.hasOwnWords;

export const approvalOnWordOf = ({
  artifactId,
  revision,
  messageId,
  plan,
  messages,
}: Params): ApprovalOnWordOutcome => {
  if (plan === null || plan.artifactId !== artifactId || plan.status !== 'active') {
    return { kind: 'refused', reason: 'unknown_plan' };
  }
  if (plan.revision !== revision) {
    return { kind: 'refused', reason: 'stale_revision' };
  }
  const cited = messages.find((message) => message.id === messageId);
  if (cited === undefined) {
    return { kind: 'refused', reason: 'no_message' };
  }
  if (!isOwnerMessage({ message: cited })) {
    return { kind: 'refused', reason: 'not_owner_message' };
  }
  if (cited.createdAt <= plan.readyAt) {
    return { kind: 'refused', reason: 'older_than_revision' };
  }
  const latest = messages
    .filter((message) => isOwnerMessage({ message }))
    .reduce<ApprovalMessageFact | null>(
      (best, message) => (best === null || message.createdAt >= best.createdAt ? message : best),
      null,
    );
  if (latest === null || latest.id !== cited.id) {
    return { kind: 'refused', reason: 'not_latest_message' };
  }
  if (cited.acceptedRunId === null) {
    return { kind: 'refused', reason: 'not_read_yet' };
  }
  return { kind: 'ok' };
};
