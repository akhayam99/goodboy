import type { VoiceArgShape, VoiceCatalogEntry } from '@goodboy/core/voice';
import type { ArgSpec } from '../commands/argSpec';
import { choiceEntries } from '../commands/resolve/entries/choiceEntries';
import { objectKindOf } from '../commands/resolve/objectKindOf';
import type { AnyVoiceCommand } from '../commands/voiceCommand';
import { COMMAND_SUMMARIES } from './commandSummaries';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type SpecParams = {
  readonly spec: ArgSpec;
};

type CommandParams = {
  readonly command: AnyVoiceCommand;
};

const argShapeOf = ({ spec }: SpecParams): VoiceArgShape => {
  if ((spec.choices ?? []).length > 0) {
    return 'choice';
  }
  if (objectKindOf({ kind: spec.kind }) !== null) {
    return 'object';
  }
  return spec.kind === 'number' || spec.kind === 'money' ? 'number' : 'text';
};

const descriptionOf = ({ command }: CommandParams): string => {
  const examples = [command.phrases.en[0], command.phrases.it[0]]
    .filter((phrase) => phrase !== undefined && phrase !== '')
    .map((phrase) => `"${phrase}"`);
  const said = examples.length === 0 ? '' : ` Said like: ${examples.join(', ')}.`;
  return `${COMMAND_SUMMARIES[command.id] ?? ''}${said}`.trim();
};

export const voiceCatalogOf = ({ commands }: Params): ReadonlyArray<VoiceCatalogEntry> =>
  commands
    .filter((command) => command.control === undefined)
    .map((command) => ({
      id: command.id,
      args: Object.entries(command.args).map(([name, spec]) => ({
        name,
        kind: spec.kind,
        shape: argShapeOf({ spec }),
        isOptional: spec.isOptional === true || spec.isScreenDefault === true,
        choices: spec.choices ?? [],
        choiceLabels: choiceEntries({ choices: spec.choices ?? [] }).map((entry) => entry.label),
      })),
      description: descriptionOf({ command }),
    }));
