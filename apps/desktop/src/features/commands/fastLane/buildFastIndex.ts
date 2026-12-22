import type { AnyVoiceCommand } from '../voiceCommand';
import { compiledPatternsOf } from './compiledPatternsOf';
import { FAST_ENTRIES } from './patterns/fastEntries';
import type { CompiledPattern, FastEntry, FastIndex } from './fastTypes';
import { phrasesOf } from './phrasesOf';
import { slottedPhraseOf } from './slottedPhraseOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const declaredEntriesOf = ({ commands }: Params): ReadonlyArray<FastEntry> =>
  commands
    .filter((command) => command.control === undefined)
    .flatMap((command) =>
      phrasesOf({ phrases: command.phrases }).flatMap((text) => {
        const slotted = slottedPhraseOf({ text, schema: command.args });
        return slotted === null
          ? []
          : [
              {
                commandId: command.id,
                phrases: { it: [slotted.text], en: [] },
                fixed: slotted.fixed,
                isDerived: true,
              },
            ];
      }),
    );

export const buildFastIndex = ({ commands }: Params): FastIndex => {
  const index = new Map<string, CompiledPattern[]>();
  const entries = [...FAST_ENTRIES, ...declaredEntriesOf({ commands })];
  for (const pattern of compiledPatternsOf({ commands, entries })) {
    const first = pattern?.parts[0];
    if (pattern === null || first === undefined || first.kind !== 'word') {
      continue;
    }
    const bucket = index.get(first.key) ?? [];
    bucket.push(pattern);
    index.set(first.key, bucket);
  }
  return index;
};
