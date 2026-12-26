import { useEffect, useRef } from 'react';
import type { Session } from '@goodboy/types';
import { useAppStore, useCurrentWorkspace } from '../../../store';
import { useNowSessions } from '../../../shared/hooks/useNowSessions';
import { announce } from '../../../shared/lib/announcer';
import { saidDecisions } from '../../../features/decisions/saidDecisions';
import { needsYouReasonOf } from './needsYouReasonOf';
import { needsYouAnnouncement } from './needsYouAnnouncement';

const AFTER_THE_CHAT_MS = 400;

type SayParams = {
  readonly sessions: ReadonlyArray<Session>;
};

type Seen = {
  readonly workspaceId: string | null;
  readonly ids: ReadonlySet<string>;
};

export const useNeedsYouAnnouncement = (): void => {
  const { needsYou } = useNowSessions({});
  const workspaceId = useCurrentWorkspace()?.id ?? null;
  const seen = useRef<Seen | null>(null);

  useEffect(() => {
    const previous = seen.current;
    seen.current = { workspaceId, ids: new Set(needsYou.map((session) => session.id)) };
    if (previous === null || previous.workspaceId !== workspaceId) {
      return;
    }
    const say = ({ sessions }: SayParams): void => {
      const message = needsYouAnnouncement({
        previousIds: previous.ids,
        sessions,
        reasonOf: ({ session }) => needsYouReasonOf({ state: useAppStore.getState(), session }),
      });
      if (message !== null) {
        announce({ message });
      }
    };
    const openId = useAppStore.getState().currentSessionId;
    say({ sessions: needsYou.filter((session) => session.id !== openId) });
    const open = needsYou.filter(
      (session) => session.id === openId && !previous.ids.has(session.id),
    );
    if (open.length > 0) {
      setTimeout(
        () =>
          say({
            sessions: open.filter((session) => !saidDecisions.wasJustSaid({ scope: session.id })),
          }),
        AFTER_THE_CHAT_MS,
      );
    }
  }, [needsYou, workspaceId]);
};
