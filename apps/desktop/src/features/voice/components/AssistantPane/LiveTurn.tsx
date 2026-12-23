import { useAppStore } from '../../../../store';
import { useIsVoiced } from '../../hooks/useIsVoiced';
import { SaidBubble } from './SaidBubble';
import { WorkingLine } from './WorkingLine';

export const LiveTurn = () => {
  const mic = useAppStore((state) => state.voiceMic);
  const said = useAppStore((state) => state.voiceHeard?.said ?? '');
  const pendingWords = useAppStore((state) => state.voiceHeard?.pendingWords ?? 0);
  const isThinking = useAppStore((state) => state.voiceHeard?.verdict === 'working');
  const isVoiced = useIsVoiced();
  const isListening = mic === 'listening';
  return (
    <li
      data-testid="ask-turn"
      data-assistant-live=""
      className="flex min-w-0 flex-col items-end gap-default"
    >
      <SaidBubble
        said={said}
        pendingWords={pendingWords}
        isFinal={!isListening}
        isVoiced={isVoiced}
      />
      {isThinking && !isListening ? (
        <div className="flex w-full min-w-0 flex-col items-start">
          <WorkingLine label={null} />
        </div>
      ) : null}
    </li>
  );
};
