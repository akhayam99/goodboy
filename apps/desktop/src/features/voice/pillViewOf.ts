import type { VoiceDictation, VoiceHeard, VoiceMic } from '../../store/slices/voice/state';
import type { FloatView } from './floatViewOf';

export type PillView = Extract<
  FloatView,
  { readonly kind: 'none' | 'listening' | 'working' | 'unloaded' | 'dictating' }
>;

type Params = {
  readonly floatId: string | null;
  readonly isVoicePage: boolean;
  readonly mic: VoiceMic;
  readonly heard: VoiceHeard | null;
  readonly dictation: VoiceDictation | null;
};

const NONE: PillView = { kind: 'none' };

export const pillViewOf = ({
  floatId,
  isVoicePage,
  mic,
  heard,
  dictation,
}: Params): PillView | null => {
  if (dictation !== null) {
    return {
      kind: 'dictating',
      name: dictation.name,
      said: dictation.said,
      pendingWords: dictation.pendingWords,
    };
  }
  if (floatId === null || isVoicePage || heard === null) {
    return NONE;
  }
  if (heard.verdict === 'listening' && mic === 'listening') {
    return { kind: 'listening', said: heard.said, pendingWords: heard.pendingWords };
  }
  if (heard.verdict === 'listening') {
    return { kind: 'working', said: heard.said };
  }
  if (heard.verdict === 'unloaded') {
    return { kind: 'unloaded', heardId: heard.id, said: heard.said };
  }
  if (heard.verdict === 'working') {
    return { kind: 'working', said: heard.said };
  }
  return null;
};
