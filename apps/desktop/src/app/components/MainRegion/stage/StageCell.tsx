import type { ReactNode } from 'react';
import { brandId, type SessionId } from '@goodboy/types';
import { useSessionById } from '../../../../store';
import { focusStageSession } from '../../../../shared/navigation/focusStageSession';
import { CellShortcutContext } from '../../../../shared/keyboard/CellShortcutContext';
import { SessionFrame } from '../../SessionRail/SessionFrame';

type Props = {
  readonly sessionId: string;
  readonly isFocused: boolean;
  readonly children: ReactNode;
};

export const StageCell = ({ sessionId, isFocused, children }: Props) => {
  const id = brandId<SessionId>({ value: sessionId });
  const session = useSessionById(id);
  if (session === null) {
    return null;
  }
  return (
    <div
      data-stage-cell={sessionId}
      className="relative flex min-h-0 min-w-0 flex-1"
      onPointerDownCapture={() => {
        if (!isFocused) {
          focusStageSession({ sessionId: id });
        }
      }}
    >
      <CellShortcutContext.Provider value={isFocused}>
        <SessionFrame session={session} isToolsShown={isFocused}>
          {children}
        </SessionFrame>
      </CellShortcutContext.Provider>
    </div>
  );
};
