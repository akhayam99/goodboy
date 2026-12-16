import type { ArgKind } from '../argKind';
import type { AnyVoiceCommand } from '../voiceCommand';

type Params = {
  readonly command: AnyVoiceCommand;
};

const CONTEXT_KINDS: ReadonlySet<ArgKind> = new Set<ArgKind>(['ask', 'question', 'lead']);

export const isOwnedPhrase = ({ command }: Params): boolean =>
  command.control === undefined &&
  Object.values(command.args).every(
    (spec) =>
      spec.isScreenDefault === true || spec.isOptional === true || CONTEXT_KINDS.has(spec.kind),
  );
