import { ArrowRightLeft, EyeOff, RotateCcw } from '@goodboy/ui/icons';
import type { WeightClass } from '@goodboy/types/weights';
import type { ModelActionTarget, ObjectKindDefinition } from '../types';

export type ModelWeightChoice = {
  readonly weight: WeightClass;
  readonly label: string;
};

type MoveParams = {
  readonly weight: WeightClass;
};

export type ModelFacts = {
  readonly provider: string;
  readonly choices: ReadonlyArray<ModelWeightChoice>;
  readonly isMoved: boolean;
  readonly isLastOn: boolean;
  readonly onMove: (params: MoveParams) => Promise<void>;
  readonly onReset: () => Promise<void>;
  readonly onTurnOff: () => Promise<void>;
};

export const MODEL_KIND: ObjectKindDefinition<ModelActionTarget, ModelFacts> = {
  noun: 'model',
  facts: ({ target }) => target.facts,
  adapted: ({ facts }) =>
    facts.choices.map((choice) => ({
      id: `model.moveTo.${choice.weight}`,
      label: `Move to ${choice.label}`,
      icon: ArrowRightLeft,
      group: 'act',
      when: () => true,
      run: () => facts.onMove({ weight: choice.weight }),
    })),
  actions: [
    {
      id: 'model.reset',
      label: 'Back to its own weight',
      icon: RotateCcw,
      group: 'act',
      when: ({ facts }) => facts.isMoved,
      run: ({ facts }) => facts.onReset(),
    },
    {
      id: 'model.turnOff',
      label: 'Turn off',
      icon: EyeOff,
      group: 'stop',
      description: ({ facts }) => (facts.isLastOn ? null : 'In every workspace'),
      when: () => true,
      blockedReason: ({ facts }) =>
        facts.isLastOn ? `The last model of ${facts.provider} stays on` : null,
      run: ({ facts }) => facts.onTurnOff(),
    },
  ],
};
