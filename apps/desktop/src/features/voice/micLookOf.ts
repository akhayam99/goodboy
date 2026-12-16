import type { Tone } from '@goodboy/ui';
import type { VoiceMic } from '../../store/slices/voice/state';

type Params = {
  readonly mic: VoiceMic;
};

export type MicLook = {
  readonly word: string;
  readonly tone: Tone;
  readonly isRing: boolean;
};

const MIC_LOOKS = {
  ready: { word: 'Ready', tone: 'success', isRing: false },
  listening: { word: 'Listening', tone: 'danger', isRing: false },
  working: { word: 'Working', tone: 'info', isRing: false },
  blocked: { word: 'Microphone blocked', tone: 'warning', isRing: false },
  downloading: { word: 'Speech model downloading', tone: 'neutral', isRing: true },
} as const satisfies Record<VoiceMic, MicLook>;

export const micLookOf = ({ mic }: Params): MicLook => MIC_LOOKS[mic];
