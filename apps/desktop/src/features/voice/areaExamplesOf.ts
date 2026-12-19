import type { AnyVoiceCommand } from '../commands/voiceCommand';
import { voiceAreaNameOf } from './voiceAreaNameOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly limit: number;
};

export type AreaExamples = {
  readonly area: string;
  readonly name: string;
  readonly count: number;
  readonly phrases: ReadonlyArray<string>;
};

type PhraseParams = {
  readonly command: AnyVoiceCommand;
};

const SLOT = '{';

const phraseOf = ({ command }: PhraseParams): string | null => {
  const found = [...command.phrases.en, ...command.phrases.it].find(
    (phrase) => !phrase.includes(SLOT),
  );
  return found ?? null;
};

export const areaExamplesOf = ({ commands, limit }: Params): ReadonlyArray<AreaExamples> => {
  const byId = new Map(commands.map((command) => [command.id, command]));
  const areas = new Map<string, Array<AnyVoiceCommand>>();
  for (const command of byId.values()) {
    areas.set(command.area, [...(areas.get(command.area) ?? []), command]);
  }
  return [...areas]
    .map(([area, members]) => ({
      area,
      name: voiceAreaNameOf({ area }),
      count: members.length,
      phrases: members
        .filter((command) => command.control === undefined)
        .map((command) => phraseOf({ command }))
        .filter((phrase): phrase is string => phrase !== null)
        .slice(0, 2),
    }))
    .filter((entry) => entry.phrases.length > 0)
    .sort((left, right) => right.count - left.count)
    .slice(0, limit);
};
