import type { HandleTable, VoiceToolCall, VoiceToolResult } from '@goodboy/core/voice';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { phraseReadsOf } from '../tools/look/untrusted/phraseReadsOf';
import { lookMeaningOf } from './lookMeaningOf';

type Params = {
  readonly looks: ReadonlyArray<VoiceToolCall>;
  readonly handles: HandleTable<ResolvedValue>;
};

type NewLooks = {
  readonly looks: ReadonlyArray<VoiceToolCall>;
  readonly repeated: ReadonlyArray<VoiceToolResult>;
};

const ALREADY_READ = 'Already read for this sentence: use that result and answer now with say.';

export const newLooksOf = ({ looks, handles }: Params): NewLooks => {
  const { looked } = phraseReadsOf({ handles });
  const meanings = looks.map((call) => lookMeaningOf({ call }));
  const isRepeated = meanings.map(
    (meaning, index) => looked.has(meaning) || meanings.indexOf(meaning) < index,
  );
  return {
    looks: looks.filter((_, index) => isRepeated[index] !== true),
    repeated: looks
      .filter((_, index) => isRepeated[index] === true)
      .map(({ tool, args }) => ({
        tool,
        argsLine: JSON.stringify(args),
        text: ALREADY_READ,
        isUntrusted: false,
      })),
  };
};
