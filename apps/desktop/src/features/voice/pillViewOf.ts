import type { VoiceDictation, VoiceHeard, VoiceMic } from '../../store/slices/voice/state';

export type PillView =
  | { readonly kind: 'none' }
  | { readonly kind: 'listening'; readonly said: string; readonly pendingWords: string }
  | { readonly kind: 'working'; readonly said: string }
  | {
      readonly kind: 'dictating';
      readonly name: string;
      readonly said: string;
      readonly pendingWords: string;
    }
  | { readonly kind: 'unloaded'; readonly heardId: string; readonly said: string };

type Params = {
  readonly isPaneOpen: boolean;
  readonly isCardShown: boolean;
  readonly mic: VoiceMic;
  readonly heard: VoiceHeard | null;
  readonly dictation: VoiceDictation | null;
};

const NONE: PillView = { kind: 'none' };

export const pillViewOf = ({
  isPaneOpen,
  isCardShown,
  mic,
  heard,
  dictation,
}: Params): PillView => {
  if (dictation !== null) {
    return {
      kind: 'dictating',
      name: dictation.name,
      said: dictation.said,
      pendingWords: dictation.pendingWords,
    };
  }
  if (isPaneOpen || isCardShown || heard === null) {
    return NONE;
  }
  if (heard.verdict === 'listening' && mic === 'listening') {
    return { kind: 'listening', said: heard.said, pendingWords: heard.pendingWords };
  }
  if (heard.verdict === 'listening' || heard.verdict === 'working') {
    return { kind: 'working', said: heard.said };
  }
  if (heard.verdict === 'unloaded') {
    return { kind: 'unloaded', heardId: heard.id, said: heard.said };
  }
  return NONE;
};
