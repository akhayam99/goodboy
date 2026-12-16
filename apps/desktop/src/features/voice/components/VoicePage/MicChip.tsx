import { StatusDot } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { micLookOf } from '../../micLookOf';
import { micWordOf } from '../../micWordOf';

export const MicChip = () => {
  const mic = useAppStore((state) => state.voiceMic);
  const verdict = useAppStore((state) => state.voiceHeard?.verdict ?? 'idle');
  const planStatus = useAppStore((state) => state.voicePlan?.status ?? null);
  const word = micWordOf({ mic, verdict, planStatus });
  const look = micLookOf({ mic: word });
  return (
    <span
      role="status"
      aria-live="polite"
      data-voice-mic={word}
      className="inline-flex items-center gap-tight text-meta text-muted-foreground"
    >
      <StatusDot tone={look.tone} isRing={look.isRing} pulsing={word === 'listening'} />
      <span>{look.word}</span>
    </span>
  );
};
