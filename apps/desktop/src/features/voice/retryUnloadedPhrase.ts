import { formatError } from '@goodboy/ui';
import type { ActionEnv } from '../actions/types';
import type { AppStore } from '../../store/store';
import { loadVoiceEngine } from './loadVoiceEngine';
import type { VoiceEngine } from './voiceEngine';

type Params = {
  readonly heardId: string;
  readonly getState: () => AppStore;
  readonly env: ActionEnv;
};

const engineOrNull = (): Promise<VoiceEngine | null> =>
  loadVoiceEngine().catch((error: unknown) => {
    console.warn(`voice engine load failed again: ${formatError(error)}`);
    return null;
  });

export const retryUnloadedPhrase = async ({ heardId, getState, env }: Params): Promise<void> => {
  const held = getState().voiceHeard;
  if (held === null || held.id !== heardId || held.verdict !== 'unloaded') {
    return;
  }
  getState().voiceStartReload({ heardId });
  const engine = await engineOrNull();
  const current = getState().voiceHeard;
  if (current === null || current.id !== heardId || current.verdict !== 'working') {
    return;
  }
  if (engine === null) {
    getState().voiceMarkUnloaded({ heardId, said: held.said, language: held.language });
    return;
  }
  if (held.said === '') {
    getState().voiceForgetHeard();
    return;
  }
  await getState().submitUtterance({
    text: held.said,
    language: held.language,
    source: held.source,
    isFloating: getState().voiceFloatId !== null,
    ports: engine.portsOf({ env }),
  });
};
