import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import type { FnPhase } from './fnGestureOf';
import { fnPhaseOf } from './fnPhaseOf';

const VOICE_FN_EVENT = 'voice-fn-hold';

type PhaseParams = {
  readonly phase: FnPhase;
};

type Params = {
  readonly onPhase: (params: PhaseParams) => void;
};

export const listenFnHold = ({ onPhase }: Params): Promise<() => void> =>
  getCurrentWebviewWindow().listen<unknown>(VOICE_FN_EVENT, (event) => {
    const phase = fnPhaseOf({ payload: event.payload });
    if (phase !== null) {
      onPhase({ phase });
    }
  });
