import { formatError } from '@goodboy/ui';
import type { VoicePorts } from '../../commands/voicePorts';
import type { AppStore } from '../../../store/store';
import { VOICE_UNLOADED_LINE } from '../voiceUnloadedLine';
import { spokenStepOf } from './spokenStepOf';

type Params = {
  readonly getState: () => AppStore;
  readonly loadPorts: () => Promise<VoicePorts>;
};

const POLL_MS = 150;

const pump = { isRunning: false };

const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, POLL_MS));

const pumpQueue = async ({ getState, loadPorts }: Params): Promise<void> => {
  for (;;) {
    const head = getState().voiceSpoken.find((spoken) => spoken.isFinal);
    if (head === undefined) {
      return;
    }
    if (spokenStepOf({ state: getState(), spoken: head }).kind === 'wait') {
      await pause();
      continue;
    }
    const ports = await loadPorts().catch((error: unknown) => {
      console.warn(`voice engine load failed: ${formatError(error)}`);
      return null;
    });
    const state = getState();
    if (!state.voiceSpoken.some((spoken) => spoken.id === head.id)) {
      continue;
    }
    if (ports === null) {
      state.voiceSpokenDrop({ id: head.id });
      state.voiceShowHeard({
        heard: {
          id: crypto.randomUUID(),
          captureId: null,
          said: head.said,
          pendingWords: 0,
          source: 'voice',
          language: head.language,
          verdict: 'unloaded',
          error: VOICE_UNLOADED_LINE,
        },
      });
      continue;
    }
    const step = spokenStepOf({ state, spoken: head });
    if (step.kind === 'wait') {
      continue;
    }
    state.voiceSpokenDrop({ id: head.id });
    void state
      .submitUtterance({
        text: step.kind === 'join' ? `${step.said} ${head.said}` : head.said,
        language: head.language,
        source: 'voice',
        isPicked: step.kind === 'run' && step.isLate,
        ...(step.kind === 'join' ? { joinsHeardId: step.heardId } : {}),
        ports: { ...ports, readWorkspace: () => head.workspaceId },
      })
      .catch((error: unknown) => console.warn(`voice phrase failed: ${formatError(error)}`));
  }
};

export const pumpSpoken = async ({ getState, loadPorts }: Params): Promise<void> => {
  if (pump.isRunning) {
    return;
  }
  pump.isRunning = true;
  try {
    await pumpQueue({ getState, loadPorts });
  } finally {
    pump.isRunning = false;
  }
};
