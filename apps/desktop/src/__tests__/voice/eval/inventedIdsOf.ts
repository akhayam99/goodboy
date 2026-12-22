import type { ArgKind } from '../../../features/commands/argKind';
import type { PlanInputStep } from '../../../features/commands/plan';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';

type Params = {
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly shown: string;
};

const FREE_KINDS: ReadonlySet<ArgKind> = new Set(['text', 'number', 'money', 'time', 'choice']);

export const inventedIdsOf = ({ steps, commands, shown }: Params): ReadonlyArray<string> =>
  steps.flatMap((step) => {
    const command = commands.find((candidate) => candidate.id === step.commandId);
    if (command === undefined) {
      return [step.commandId];
    }
    return Object.entries(step.args).flatMap(([name, raw]) => {
      const kind = command.args[name]?.kind;
      if (kind === undefined || FREE_KINDS.has(kind)) {
        return [];
      }
      if (typeof raw === 'string') {
        return shown.includes(raw) ? [] : [raw];
      }
      if (typeof raw === 'object' && 'handle' in raw) {
        return shown.includes(raw.handle) ? [] : [raw.handle];
      }
      return [];
    });
  });
