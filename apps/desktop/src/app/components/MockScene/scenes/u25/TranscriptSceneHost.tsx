import { useEffect, useState } from 'react';
import { brandId } from '@goodboy/types';
import type { Agent, AgentId, TurnEvent } from '@goodboy/types';
import { ChatView } from '../../../../../features/chat/components/ChatView';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { useAppStore } from '../../../../../store';
import { NOW, SESSION, seedActivityRunScene } from '../activityRunSeed';

type Props = {
  readonly events: ReadonlyArray<TurnEvent>;
  readonly width?: number;
  readonly theme?: 'light' | 'dark';
};

const AGENT_ID = brandId<AgentId>({ value: 'mock-chat-agent' });

const AGENT: Agent = {
  id: AGENT_ID,
  sessionId: SESSION.id,
  name: 'Export speed up',
  kind: 'implementer',
  status: 'completed',
  ordinal: 1,
  lastFinishedAt: NOW,
  lastViewedAt: NOW,
};

export const TranscriptSceneHost = ({ events, width, theme }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (theme !== undefined) {
      applyDocumentTheme({ theme });
    }
    seedActivityRunScene();
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION.id]: [AGENT] },
      selectedAgentId: { [SESSION.id]: AGENT_ID },
      transcripts: { [AGENT_ID]: events },
      loadAgentTranscript: async () => undefined,
      sessionOpenQuestions: { [SESSION.id]: [] },
      sessionAnsweredQuestions: { [SESSION.id]: [] },
      sessionEvents: { [SESSION.id]: [] },
    });
    setIsReady(true);
  }, [events, theme]);

  if (!isReady) {
    return null;
  }

  return (
    <div
      className="flex h-screen flex-col bg-background"
      style={{ width: width === undefined ? '100vw' : `${width}px` }}
    >
      <ChatView session={SESSION} />
    </div>
  );
};
