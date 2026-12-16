import { useCallback, useRef } from 'react';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { StartRun } from '../../StartRun/StartRun';

type Props = {
  readonly session: Session;
};

type LeaveParams = {
  readonly text: string;
};

const PLACEHOLDER = 'What should it do?';

export const EmptySessionStart = ({ session }: Props) => {
  const draft = useAppStore((state) => state.sessionStartDrafts[session.id] ?? '');
  const setSessionStartDraft = useAppStore((state) => state.setSessionStartDraft);
  const wasStartedRef = useRef(false);
  const onStarted = useCallback((): void => {
    wasStartedRef.current = true;
    setSessionStartDraft({ sessionId: session.id, text: '' });
  }, [session.id, setSessionStartDraft]);
  const onLeave = useCallback(
    ({ text }: LeaveParams): void => {
      if (wasStartedRef.current) {
        return;
      }
      setSessionStartDraft({ sessionId: session.id, text });
    },
    [session.id, setSessionStartDraft],
  );

  return (
    <StartRun
      workspaceId={session.workspaceId}
      sessionId={session.id}
      placeholder={PLACEHOLDER}
      seedText={draft}
      onStarted={onStarted}
      onLeave={onLeave}
    />
  );
};
