import { riskOf } from '../../../features/commands/riskOf';
import type { StepOutcome } from '../../../features/commands/stepOutcome';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { markStepsUndone } from './markStepsUndone';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planId: string;
  readonly index: number;
  readonly command: AnyVoiceCommand;
  readonly outcome: StepOutcome;
  readonly text: string;
  readonly stackIdsBefore: ReadonlyArray<string>;
  readonly ports: VoicePorts;
};

type UndoIdParams = Omit<Params, 'set' | 'planId' | 'index'>;

type BindParams = Pick<Params, 'set' | 'get' | 'planId' | 'index'> & {
  readonly undoId: string | null;
};

const undoIdOf = ({
  get,
  command,
  outcome,
  text,
  stackIdsBefore,
  ports,
}: UndoIdParams): string | null => {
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

const bindToHistory = ({ set, get, planId, index, undoId }: BindParams): string | null => {
  if (undoId === null) {
    return null;
  }
  set((state) => ({
    undoStack: state.undoStack.map((operation) =>
      operation.id === undoId
        ? {
            ...operation,
            undo: async () => {
              const result = await operation.undo();
              if (result !== false && result !== 0) {
                await markStepsUndone({ set, get, entryId: planId, undone: [index], gone: [] });
              }
              return result;
            },
          }
        : operation,
    ),
  }));
  return undoId;
};

export const registerUndo = ({ set, get, planId, index, ...rest }: Params): string | null =>
  bindToHistory({ set, get, planId, index, undoId: undoIdOf({ get, ...rest }) });
