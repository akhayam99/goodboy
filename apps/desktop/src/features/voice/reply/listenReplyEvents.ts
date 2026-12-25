import type { UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';
import { parsedReplySpeechOf } from './parsedReplySpeechOf';
import { parsedReplyVoiceOf } from './parsedReplyVoiceOf';
import type { ReplySpeech, ReplyVoice } from './replyTypes';

const MODEL_EVENT = 'voice-reply-model';
const STATE_EVENT = 'voice-reply-state';

type VoiceParams = {
  readonly voice: ReplyVoice;
};

type SpeechParams = {
  readonly speech: ReplySpeech;
};

type Params = {
  readonly onVoice: (params: VoiceParams) => void;
  readonly onSpeech: (params: SpeechParams) => void;
};

export const listenReplyEvents = async ({ onVoice, onSpeech }: Params): Promise<UnlistenFn> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  const here = getCurrentWebviewWindow();
  const stops = await Promise.all([
    here.listen<unknown>(MODEL_EVENT, (event) => {
      const voice = parsedReplyVoiceOf({ value: event.payload });
      if (voice !== null) {
        onVoice({ voice });
      }
    }),
    here.listen<unknown>(STATE_EVENT, (event) => {
      const speech = parsedReplySpeechOf({ value: event.payload });
      if (speech !== null) {
        onSpeech({ speech });
      }
    }),
  ]);
  return () => stops.forEach((stop) => stop());
};
