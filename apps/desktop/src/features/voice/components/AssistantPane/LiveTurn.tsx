import { useAppStore } from '../../../../store';
import { SaidBubble } from './SaidBubble';
import { AgentWorking } from '../AgentWorking';

export const LiveTurn = () => {
  const mic = useAppStore((state) => state.voiceMic);
  const said = useAppStore((state) => state.voiceHeard?.said ?? '');
  const pendingWords = useAppStore((state) => state.voiceHeard?.pendingWords ?? '');
  const isThinking = useAppStore((state) => state.voiceHeard?.verdict === 'working');
  const isListening = mic === 'listening';
  const hasWords = said !== '' || pendingWords !== '';
  const isWorking = isThinking && !isListening;
  if (!hasWords && !isWorking) {
    return null;
  }
  return (
    <li
      data-testid="ask-turn"
      data-assistant-live=""
      className="flex min-w-0 flex-col items-end gap-default"
    >
      {hasWords ? <SaidBubble said={said} pendingWords={isListening ? pendingWords : ''} /> : null}
      {isWorking ? (
        <div className="flex w-full min-w-0 flex-col items-start">
          <AgentWorking label={null} />
        </div>
      ) : null}
    </li>
  );
};
