import { formatError } from '@goodboy/ui';
import { toCommandError } from '../../../shared/lib/invokeCommand';
import type { AppStore } from '../../../store/store';
import { ensureVoiceSpare } from '../../../store/slices/voice/warm/ensureVoiceSpare';
import { voiceListenStart } from '../commands/voiceListenStart';
import { voiceListenStop } from '../commands/voiceListenStop';
import { loadVoiceEngine } from '../loadVoiceEngine';
import { offeredLanguagesOf } from '../offeredLanguagesOf';
import { openAssistantChat } from '../openAssistantChat';
import { vocabularyOf } from '../vocabularyOf';
import { warmSpeechEngine } from '../warmSpeechEngine';
import { windowLabelOf } from '../windowLabelOf';
import { windowVoiceRelease } from '../windowVoiceRelease';
import { faultListening } from './faultListening';
import { firstListenNote } from './firstListenNote';
import { isWindowInFront } from './isWindowInFront';
import { setListeningAway } from './setListeningAway';

type Params = {
  readonly getState: () => AppStore;
};

type OpenParams = Params & {
  readonly token: string;
  readonly windowLabel: string;
};

type Starts = {
  last: Promise<void>;
};

const starts: Starts = { last: Promise.resolve() };

const openListening = async ({ getState, token, windowLabel }: OpenParams): Promise<void> => {
  await windowVoiceRelease.whenDone();
  const state = getState();
  if (state.voiceListening?.token !== token) {
    return;
  }
  const { choice, settled, spoken } = state.voiceLanguage;
  try {
    const { listenId } = await voiceListenStart({
      windowLabel,
      language: choice,
      vocabulary: vocabularyOf({ state }),
      offered: offeredLanguagesOf({ spoken }),
      settled,
    });
    const live = getState().voiceListening;
    if (live === null || live.token !== token) {
      await voiceListenStop({ windowLabel, listenId }).catch((error: unknown) =>
        console.warn(`voice listen stop failed: ${formatError(error)}`),
      );
      return;
    }
    getState().voiceListenOpen({ token, listenId });
    if (getState().voiceMic !== 'listening') {
      getState().setVoiceMic({ mic: 'ready' });
    }
    const note = firstListenNote();
    if (note !== null) {
      getState().voiceListenTell({ note });
    }
    const isInFront = await isWindowInFront();
    await setListeningAway({
      isAway: getState().voiceListening?.isAway === true || !isInFront,
      getState,
    });
  } catch (rejection: unknown) {
    if (getState().voiceListening?.token !== token) {
      return;
    }
    faultListening({ error: toCommandError(rejection), getState });
  }
};

export const startListening = async ({ getState }: Params): Promise<void> => {
  const state = getState();
  if (state.voiceListening !== null) {
    return;
  }
  const token = crypto.randomUUID();
  const windowLabel = windowLabelOf();
  state.voiceListenBegin({ token, windowLabel });
  openAssistantChat({ isWide: false });
  void loadVoiceEngine().catch((error: unknown) =>
    console.warn(`voice engine early load failed, the phrase shows it: ${formatError(error)}`),
  );
  warmSpeechEngine();
  ensureVoiceSpare({
    state,
    sessionId: state.currentSessionId,
    workspaceId: state.currentWorkspaceId,
  });
  const run = starts.last.then(() => openListening({ getState, token, windowLabel }));
  starts.last = run;
  await run;
};
