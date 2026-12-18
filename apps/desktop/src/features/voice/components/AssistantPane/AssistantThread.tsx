import { useMemo, useRef } from 'react';
import { useAskFollow } from '../../../../shared/hooks/useAskFollow';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { useVoiceTurnIds } from '../../hooks/useVoiceTurnIds';
import { AssistantTurn } from './AssistantTurn';
import { LiveTurn } from './LiveTurn';

type Props = {
  readonly ports: VoicePorts;
};

export const AssistantThread = ({ ports }: Props) => {
  const newestFirst = useVoiceTurnIds();
  const ids = useMemo(() => [...newestFirst].reverse(), [newestFirst]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastId = ids[ids.length - 1];
  const contentLength = useAppStore((state) => {
    const last = lastId === undefined ? undefined : state.voiceTurns[lastId];
    return last === undefined ? 0 : last.items.length + last.steps.length;
  });
  const isLive = useAppStore((state) => {
    const heard = state.voiceHeard;
    return (
      state.voiceMic === 'listening' ||
      (heard !== null && heard.verdict === 'working' && state.voiceTurns[heard.id] === undefined)
    );
  });
  useAskFollow({
    endRef,
    isActive: true,
    contentLength,
    turnCount: ids.length + (isLive ? 1 : 0),
  });
  return (
    <>
      <ol data-testid="ask-thread" className="flex min-w-0 flex-col gap-section">
        {ids.map((id, index) => (
          <AssistantTurn key={id} id={id} previousId={ids[index - 1] ?? null} ports={ports} />
        ))}
        {isLive ? <LiveTurn /> : null}
      </ol>
      <div ref={endRef} />
    </>
  );
};
