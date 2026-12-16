import type { AnyVoiceCommand } from '../voiceCommand';
import { compiledPatternsOf } from './compiledPatternsOf';
import { FAST_ENTRIES } from './patterns/fastEntries';
import type { CompiledPattern, FastEntry, FastIndex } from './fastTypes';
import { isOwnedPhrase } from './isOwnedPhrase';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const ownedEntriesOf = ({ commands }: Params): ReadonlyArray<FastEntry> =>
  commands
    .filter((command) => isOwnedPhrase({ command }))
    .map((command) => ({ commandId: command.id, phrases: command.phrases }));

export const buildFastIndex = ({ commands }: Params): FastIndex => {
  const index = new Map<string, CompiledPattern[]>();
  const entries = [...ownedEntriesOf({ commands }), ...FAST_ENTRIES];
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
