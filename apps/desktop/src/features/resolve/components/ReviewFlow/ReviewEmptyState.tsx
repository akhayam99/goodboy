import { CheckCheck } from '@goodboy/ui/icons';
import type { MountId, SessionId } from '@goodboy/types';
import { NoOpenComments } from './NoOpenComments';
import { NoPullRequestState } from './NoPullRequestState';

type Props = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly provider: string | null;
};

export const ReviewEmptyState = ({ sessionId, mountId, provider }: Props) =>
  provider === null ? (
    <NoPullRequestState sessionId={sessionId} />
  ) : (
    <NoOpenComments
      mountId={mountId}
      icon={CheckCheck}
      description={`Nothing on ${provider} waits for an answer.`}
    />
  );
