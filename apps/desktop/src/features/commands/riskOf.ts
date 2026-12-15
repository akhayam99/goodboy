import type { CommandEffect } from './commandEffect';
import type { CommandRisk } from './commandRisk';
import type { AnyVoiceCommand } from './voiceCommand';

type Params = {
  readonly command: AnyVoiceCommand;
};

type RisksParams = {
  readonly risks: ReadonlyArray<CommandRisk>;
};

type EffectParams = {
  readonly effect: CommandEffect;
  readonly hasUndo: boolean;
};

const STRICTNESS: Readonly<Record<CommandRisk, number>> = {
  read: 0,
  reversible: 1,
  act: 2,
  confirm: 3,
};

const ALWAYS_CONFIRM: ReadonlySet<CommandEffect> = new Set<CommandEffect>([
  'delete',
  'host',
  'send',
  'permission',
  'spend',
]);

const riskOfEffect = ({ effect, hasUndo }: EffectParams): CommandRisk => {
  if (ALWAYS_CONFIRM.has(effect)) {
    return 'confirm';
  }
  if (effect === 'navigate') {
    return 'read';
  }
  return hasUndo ? 'reversible' : 'act';
};

const strictest = ({ risks }: RisksParams): CommandRisk =>
  risks.reduce((worst, risk) => (STRICTNESS[risk] > STRICTNESS[worst] ? risk : worst));

const sourceFloorOf = ({ command }: Params): CommandRisk => {
  const { source } = command;
  if (source.kind !== 'action') {
    return 'read';
  }
  const { traits } = source;
  const isGuarded = traits.hasConfirm || traits.group === 'danger';
  return isGuarded && !traits.isUndoable ? 'confirm' : 'read';
};

export const riskOf = ({ command }: Params): CommandRisk =>
  strictest({
    risks: [
      command.risk,
      riskOfEffect({ effect: command.effect, hasUndo: command.undo !== 'none' }),
      sourceFloorOf({ command }),
    ],
  });
