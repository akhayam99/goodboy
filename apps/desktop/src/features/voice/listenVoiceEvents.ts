import type { UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import type {
  VoiceLevelPayload,
  VoiceListenStatePayload,
  VoiceMicState,
  VoiceMicStatePayload,
  VoiceTranscript,
} from './voiceTypes';

const TRANSCRIPT_EVENT = 'voice-transcript';
const MIC_STATE_EVENT = 'voice-mic-state';
const LEVEL_EVENT = 'voice-level';
const LISTEN_STATE_EVENT = 'voice-listen-state';

type TranscriptParams = {
  readonly transcript: VoiceTranscript;
};

type MicParams = {
  readonly state: VoiceMicState;
};

type LevelParams = {
  readonly level: number;
};

type ListenParams = {
  readonly listen: VoiceListenStatePayload;
};

type Params = {
  readonly onListen?: (params: ListenParams) => void;
  readonly onTranscript: (params: TranscriptParams) => void;
  readonly onMic: (params: MicParams) => void;
  readonly onLevel: (params: LevelParams) => void;
};

export const listenVoiceEvents = async ({
  onTranscript,
  onMic,
  onLevel,
  onListen,
}: Params): Promise<UnlistenFn> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  const window = getCurrentWebviewWindow();
  const stopTranscript = await window.listen<VoiceTranscript>(TRANSCRIPT_EVENT, (event) =>
    onTranscript({ transcript: event.payload }),
  );
  const stopMic = await window.listen<VoiceMicStatePayload>(MIC_STATE_EVENT, (event) =>
    onMic({ state: event.payload.state }),
  );
  const stopLevel = await window.listen<VoiceLevelPayload>(LEVEL_EVENT, (event) =>
    onLevel({ level: event.payload.level }),
  );
  const stopListen = await window.listen<VoiceListenStatePayload>(LISTEN_STATE_EVENT, (event) =>
    onListen?.({ listen: event.payload }),
  );
  return () => {
    stopTranscript();
    stopMic();
    stopLevel();
    stopListen();
  };
};
