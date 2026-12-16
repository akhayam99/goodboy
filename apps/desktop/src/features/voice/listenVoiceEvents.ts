import type { UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';
import type {
  VoiceLevelPayload,
  VoiceMicState,
  VoiceMicStatePayload,
  VoiceTranscript,
} from './voiceTypes';

const TRANSCRIPT_EVENT = 'voice-transcript';
const MIC_STATE_EVENT = 'voice-mic-state';
const LEVEL_EVENT = 'voice-level';

type TranscriptParams = {
  readonly transcript: VoiceTranscript;
};

type MicParams = {
  readonly state: VoiceMicState;
};

type LevelParams = {
  readonly level: number;
};

type Params = {
  readonly onTranscript: (params: TranscriptParams) => void;
  readonly onMic: (params: MicParams) => void;
  readonly onLevel: (params: LevelParams) => void;
};

export const listenVoiceEvents = async ({
  onTranscript,
  onMic,
  onLevel,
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
  return () => {
    stopTranscript();
    stopMic();
    stopLevel();
  };
};
