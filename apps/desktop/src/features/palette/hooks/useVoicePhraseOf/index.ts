import { useMemo } from 'react';
import { formatError } from '@goodboy/ui';
import type { ActionEnv } from '../../../actions/types';
import { parseQuery } from '../../../quick-actions/grammar';
import { withoutCallOf } from '../../../voice/withoutCallOf';
import { isAnswerablePhrase } from '../../../voice/isAnswerablePhrase';
import { phraseKindOf } from '../../../voice/phraseKindOf';
import { useLoadedOnDemand } from '../../../../shared/hooks/useLoadedOnDemand';
import { loadVoiceEngine } from '../../../voice/loadVoiceEngine';
import { voiceEngineSlot } from '../../../voice/voiceEngineSlot';
import { VOICE_UNLOADED_LINE } from '../../../voice/voiceUnloadedLine';
import type { VoicePhraseOf } from '../../commandList';
import { voicePhraseEntry } from '../../sources/voicePhraseEntry';

type Params = {
  readonly query: string;
  readonly env: ActionEnv;
  readonly isTopLevel: boolean;
};

const UNLOADED_NOTICE = `${VOICE_UNLOADED_LINE} Showing search results only.`;

type ErrorParams = {
  readonly error: unknown;
};

type VoicePhraseState = {
  readonly voicePhraseOf: VoicePhraseOf | null;
  readonly notice: string | null;
};

const peekEngine = () => voiceEngineSlot.engine;

const warnUnloaded = ({ error }: ErrorParams): void =>
  console.warn(`voice engine load failed, the palette shows search only: ${formatError(error)}`);

export const useVoicePhraseOf = ({ query, env, isTopLevel }: Params): VoicePhraseState => {
  const isPhrase = isTopLevel && query.trim() !== '' && parseQuery(query).prefix === null;
  const { loaded: engine, hasFailed } = useLoadedOnDemand({
    load: loadVoiceEngine,
    peek: peekEngine,
    shouldLoad: isPhrase,
    onError: warnUnloaded,
  });
  const voicePorts = useMemo(
    () => (engine === null ? null : engine.portsOf({ env })),
    [engine, env],
  );
  const voicePhraseOf = useMemo<VoicePhraseOf | null>(
    () =>
      !isPhrase || engine === null || voicePorts === null
        ? null
        : ({ hasSearchResults, hasMatch }) => {
            const phrase = withoutCallOf({ text: query });
            const read = phraseKindOf({
              starts: engine.commandStarts,
              text: phrase,
              hasSearchResults,
              hasMatch,
            });
            if (read === null) {
              return null;
            }
            const isAnswerable = isAnswerablePhrase({
              text: phrase,
              commands: voicePorts.commands,
            });
            const kind = isAnswerable ? 'ask' : read.kind;
            return {
              strength: read.strength,
              kind,
              isAnswerable,
              entry: voicePhraseEntry({ phrase, kind, ports: voicePorts }),
            };
          },
    [engine, isPhrase, query, voicePorts],
  );
  return { voicePhraseOf, notice: isPhrase && hasFailed ? UNLOADED_NOTICE : null };
};
