import type { ReactNode } from 'react';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { usePillView } from '../../hooks/usePillView';
import { useLoadedOnDemand } from '../../../../shared/hooks/useLoadedOnDemand';
import { loadVoiceEngine } from '../../loadVoiceEngine';
import type { PillView } from '../../pillViewOf';
import { voiceEngineSlot } from '../../voiceEngineSlot';
import { PillBar } from './PillBar';

const NONE: PillView = { kind: 'none' };

type Props = {
  readonly children: ReactNode;
};

type ErrorParams = {
  readonly error: unknown;
};

const peekEngine = () => voiceEngineSlot.engine;

const showUnloaded = ({ error }: ErrorParams): void => {
  console.warn(`voice engine load failed: ${formatError(error)}`);
  const state = useAppStore.getState();
  const heard = state.voiceHeard;
  if (heard === null) {
    return;
  }
  state.voiceMarkUnloaded({ heardId: heard.id, said: '', language: heard.language });
};

export const VoiceAnywhere = ({ children }: Props) => {
  const pill = usePillView();
  const { loaded: engine } = useLoadedOnDemand({
    load: loadVoiceEngine,
    peek: peekEngine,
    shouldLoad: pill === null,
    onError: showUnloaded,
  });
  if (pill !== null) {
    return <PillBar view={pill}>{children}</PillBar>;
  }
  if (engine === null) {
    return <PillBar view={NONE}>{children}</PillBar>;
  }
  const Float = engine.Float;
  return <Float>{children}</Float>;
};
