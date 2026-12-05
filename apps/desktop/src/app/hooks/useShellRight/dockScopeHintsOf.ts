import type { Session, SessionId } from '@goodboy/types';
import { sessionTitle } from '../../../shared/utils/sessionTitle';
import type { OpenDrawer } from '../../../store/slices/drawer/state';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';

type Params = {
  readonly panels: ReadonlyArray<OpenDrawer>;
  readonly currentSessionId: SessionId | null;
  readonly sessions: ReadonlyArray<Session>;
};

export const dockScopeHintsOf = ({
  panels,
  currentSessionId,
  sessions,
}: Params): Readonly<Record<string, string>> =>
  Object.fromEntries(
    panels.flatMap((panel) => {
      if (panel.sessionId === null || panel.sessionId === currentSessionId) {
        return [];
      }
      const session = sessionById(sessions, panel.sessionId);
      return session === undefined ? [] : [[panel.kind, `From ${sessionTitle({ session })}`]];
    }),
  );
