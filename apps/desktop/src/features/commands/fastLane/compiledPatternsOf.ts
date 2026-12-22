import type { AnyVoiceCommand } from '../voiceCommand';
import { compilePattern } from './compilePattern';
import type { CompiledPattern, FastEntry } from './fastTypes';
import { phrasesOf } from './phrasesOf';

const MAX_OBJECT_WORDS = 6;

const MAX_DERIVED_WORDS = 3;

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly entries: ReadonlyArray<FastEntry>;
};

export const compiledPatternsOf = ({
  commands,
  entries,
}: Params): ReadonlyArray<CompiledPattern | null> => {
  const compiled: Array<CompiledPattern | null> = [];
  for (const entry of entries) {
    const command = commands.find((candidate) => candidate.id === entry.commandId);
    if (command === undefined) {
      continue;
    }
    for (const text of phrasesOf({ phrases: entry.phrases })) {
      compiled.push(
        compilePattern({
          commandId: command.id,
          text,
          fixed: entry.fixed ?? {},
          aliases: entry.aliases ?? {},
          schema: command.args,
          maxSlotWords: entry.isDerived === true ? MAX_DERIVED_WORDS : MAX_OBJECT_WORDS,
          isLeadKept: entry.isLeadKept === true,
        }),
      );
    }
  }
  return compiled;
};
