import { riskOf } from '../../../features/commands/riskOf';
import type { StepOutcome } from '../../../features/commands/stepOutcome';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly command: AnyVoiceCommand;
  readonly outcome: StepOutcome;
  readonly text: string;
  readonly stackIdsBefore: ReadonlyArray<string>;
  readonly ports: VoicePorts;
};

export const registerUndo = ({
  get,
  command,
  outcome,
  text,
  stackIdsBefore,
  ports,
}: Params): string | null => {
  if (!outcome.isOk || command.undo === 'none') {
    return null;
  }
  if (command.undo === 'toast') {
    const added = get().undoStack.filter((entry) => !stackIdsBefore.includes(entry.id));
    return added.length === 1 ? (added[0]?.id ?? null) : null;
  }
  const { inverse: inverseId } = command.undo;
  const inverse = ports.commands.find((candidate) => candidate.id === inverseId);
  const args = outcome.inverse?.args;
  if (inverse === undefined || args === undefined || riskOf({ command: inverse }) === 'confirm') {
    return null;
  }
  return get().undoable({
    message: text,
    isSilent: true,
    conflictMessage: 'This can no longer be undone.',
    undo: async () => {
      const state = get();
      if (
        inverse.pre({ args, state }) !== null ||
        (inverse.confirmNow?.({ args, state }) ?? null) !== null
      ) {
        return false;
      }
      const undone = await inverse.run({ args, env: ports.env });
      return undone.isOk;
    },
  });
};
