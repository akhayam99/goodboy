import { useEffect, useState } from 'react';
import { PaneShell } from '@goodboy/ui';
import { QuestionsPane } from '../../../../../features/session/components/SessionWorkspace/parts/QuestionsPane';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../store';
import { ShellFrame, seedShellChrome } from '../shellChrome';
import {
  ANSWERED_QUESTIONS,
  CHAT_SESSION,
  CHAT_SESSION_ID,
  LENS_QUESTIONS,
  NOW,
  SESSIONS,
} from './fixtures';
import { seedChatSurfaces } from './seeds';

type Props = {
  readonly theme?: 'light' | 'dark';
  readonly isAllAnswered?: boolean;
};

export const OpenQuestionsScene = ({ theme, isAllAnswered = false }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (theme !== undefined) {
      applyDocumentTheme({ theme });
    }
    seedChatSurfaces();
    seedShellChrome({
      session: CHAT_SESSION,
      siblings: SESSIONS.filter((session) => session.id !== CHAT_SESSION_ID),
      branches: {},
      telemetryAt: NOW,
      lens: 'activity',
    });
    useAppStore.setState({
      sessionOpenQuestions: {
        [CHAT_SESSION_ID]: isAllAnswered ? [] : LENS_QUESTIONS,
      },
      sessionAnsweredQuestions: { [CHAT_SESSION_ID]: ANSWERED_QUESTIONS },
      sessionDismissedQuestions: { [CHAT_SESSION_ID]: [] },
      selectedAgentId: {},
      loadSessionOpenQuestions: async () => undefined,
      loadSessionAnsweredQuestions: async () => undefined,
      loadSessionDismissedQuestions: async () => undefined,
    });
    setIsReady(true);
  }, [isAllAnswered, theme]);

  if (!isReady) {
    return null;
  }

  return (
    <ShellFrame
      session={CHAT_SESSION}
      main={
        <PaneShell page="activity">
          <QuestionsPane session={CHAT_SESSION} />
        </PaneShell>
      }
    />
  );
};
