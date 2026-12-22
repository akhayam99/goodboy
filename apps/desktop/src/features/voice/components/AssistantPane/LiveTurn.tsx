import { DecodingText } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useIsVoiced } from '../../hooks/useIsVoiced';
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
      <p className="flex w-fit min-w-0 max-w-[min(36rem,calc(100%-6rem))] rounded-frame bg-muted px-3 py-2 text-prose text-foreground">
        <DecodingText
          committed={said}
          pendingCount={pendingWords}
          isFinal={!isListening}
          isVoiced={isVoiced}
        />
      </p>
      {isThinking && !isListening ? (
        <div className="flex w-full min-w-0 flex-col items-start">
          <WorkingLine label={null} />
        </div>
      ) : null}
    </li>
  );
};
