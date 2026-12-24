import type { UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';
import { parsedReplyVoiceOf } from './parsedReplyVoiceOf';
import type { ReplyVoice } from './replyTypes';

const MODEL_EVENT = 'voice-reply-model';

type VoiceParams = {
  readonly voice: ReplyVoice;
};

type Params = {
  readonly onVoice: (params: VoiceParams) => void;
};

export const listenReplyEvents = async ({ onVoice }: Params): Promise<UnlistenFn> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return getCurrentWebviewWindow().listen<unknown>(MODEL_EVENT, (event) => {
    const voice = parsedReplyVoiceOf({ value: event.payload });
    if (voice !== null) {
      onVoice({ voice });
    }
  });
};
