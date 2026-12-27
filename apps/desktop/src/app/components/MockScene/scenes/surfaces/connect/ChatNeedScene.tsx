import { useEffect } from 'react';
import { brandId, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { useAppStore } from '../../../../../../store';
import { NOW, SESSION } from '../../activityRunSeed';
import { mockSceneIpc } from '../../mockSceneIpc';
import { TranscriptSceneHost } from '../../u25/TranscriptSceneHost';
import { TOOL_FRAME_ANSWERS } from './toolFrameAnswers';

const NO_LIMIT = { exceeded: false, overThreshold: false, spentUsd: 0, capUsd: null };
const RUN_ID = brandId<ProviderRunId>({ value: 'scene-run' });

const EVENTS: ReadonlyArray<TurnEvent> = [
  {
    kind: 'user_text',
    runId: RUN_ID,
    text: 'Fix HBL-412. The steps to see it are in the issue.',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    at: NOW,
  },
  {
    kind: 'assistant_text',
    runId: RUN_ID,
    delta: 'I read HBL-412 first, then I look at the webhook handler.',
    at: NOW,
  },
];

const installAnswers = (): void =>
  mockSceneIpc((command) =>
    command === 'check_provider_budget' ? NO_LIMIT : TOOL_FRAME_ANSWERS[command],
  );

export const ChatNeedScene = () => {
  useEffect(() => {
    installAnswers();
    useAppStore.getState().addToolNeed({
      sessionId: SESSION.id,
      need: {
        tool: 'linear',
        workspaceId: SESSION.workspaceId,
        isReading: true,
        ids: ['scene-need'],
      },
    });
  }, []);

  return (
    <ToastProvider>
      <TranscriptSceneHost events={EVENTS} />
    </ToastProvider>
  );
};
