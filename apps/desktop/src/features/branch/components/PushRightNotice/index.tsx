import { useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { Notice } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { AccessNotice } from '../../../connect/AccessNotice';
import type { GithubRight } from '../../../integrations/github/signIn';

type Props = {
  readonly sessionId: SessionId;
  readonly right: GithubRight;
};

export const PushRightNotice = ({ sessionId, right }: Props) => {
  const workspaceId = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.workspaceId ?? null,
  );
  const scopes = useAppStore((state) =>
    workspaceId === null
      ? undefined
      : (state.githubWorkspaceStatus[workspaceId] ?? state.githubStatus)?.scopes,
  );
  const [wasAsked, setWasAsked] = useState(false);
  if (workspaceId === null) {
    return null;
  }
  if (wasAsked && scopes?.includes(right) === true) {
    return <Notice tone="success" placement="inline" role="status" title="Allowed. Push again." />;
  }
  return (
    <AccessNotice
      workspaceId={workspaceId}
      tool="github"
      need="write"
      right={right}
      title={`GitHub asks for one more right: ${right}`}
      body="It changes a workflow file, so nothing was pushed."
      openLabel="Add this right"
      onDone={() => setWasAsked(true)}
    />
  );
};
