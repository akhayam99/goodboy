import { StatusDot } from '@goodboy/ui';
import type { VoiceMic } from '../../../../store/slices/voice/state';
import { micLookOf } from '../../micLookOf';

type Props = {
  readonly mic: VoiceMic;
};

export const MicChip = ({ mic }: Props) => {
  const look = micLookOf({ mic });
  return (
    <span
      role="status"
      aria-live="polite"
      data-voice-mic={mic}
      className="inline-flex items-center gap-tight text-meta text-muted-foreground"
    >
      <StatusDot tone={look.tone} isRing={look.isRing} pulsing={mic === 'listening'} />
      <span>{look.word}</span>
    </span>
  );
};
