import { useMemo } from 'react';
import type { ActionEnv } from '../../../actions/types';
import { parseQuery } from '../../../quick-actions/grammar';
import { isAnswerablePhrase } from '../../../voice/isAnswerablePhrase';
import { phraseKindOf } from '../../../voice/phraseKindOf';
import { voicePortsOf } from '../../../voice/voicePortsOf';
import type { VoicePhraseOf } from '../../commandList';
import { voicePhraseEntry } from '../../sources/voicePhraseEntry';

type Params = {
  readonly query: string;
  readonly env: ActionEnv;
};

export const useVoicePhraseOf = ({ query, env }: Params): VoicePhraseOf | null => {
  const voicePorts = useMemo(() => voicePortsOf({ env }), [env]);
  return useMemo<VoicePhraseOf | null>(
    () =>
      query.trim() === '' || parseQuery(query).prefix !== null
        ? null
        : ({ hasSearchResults, hasMatch }) => {
            const read = phraseKindOf({ text: query, hasSearchResults, hasMatch });
            if (read === null) {
              return null;
            }
            const isAnswerable = isAnswerablePhrase({ text: query, commands: voicePorts.commands });
            const kind = isAnswerable ? 'ask' : read.kind;
            return {
              strength: read.strength,
              kind,
              isAnswerable,
              entry: voicePhraseEntry({ phrase: query, kind, ports: voicePorts }),
            };
          },
    [query, voicePorts],
  );
};
