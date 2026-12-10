import type { ReactNode } from 'react';
import { brandId, type SessionId } from '@goodboy/types';
import { useAppStore, useSessionById } from '../../../../store';
import { SessionFrame } from '../../SessionRail/SessionFrame';

type Props = {
  readonly sessionId: string;
  readonly isFocused: boolean;
  readonly children: ReactNode;
};

export const StageCell = ({ sessionId, isFocused, children }: Props) => {
  const id = brandId<SessionId>({ value: sessionId });
  const session = useSessionById(id);
  const focus = useAppStore((state) => state.setCurrentSession);
  if (session === null) {
    return null;
  }
  return (
    <div
      data-stage-cell={sessionId}
      className="relative flex min-h-0 min-w-0 flex-1"
      onPointerDownCapture={() => {
        if (!isFocused) {
          void focus(id);
        }
      }}
    >
      <SessionFrame session={session} isToolsShown={isFocused}>
        {children}
      </SessionFrame>
    </div>
  );
};
