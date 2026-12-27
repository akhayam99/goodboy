import type { AppStore } from '../../../store/store';
import { withAssistantPart } from '../../../shared/utils/assistantPart/withAssistantPart';
import { areWordsSaid } from '../areWordsSaid';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { hasPointer } from './hasPointer';
import { isAskedToWrite } from './isAskedToWrite';
import { ownWordsOf } from './ownWordsOf';
import { recentSaidOf } from './recentSaidOf';

type Params = {
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly state: AppStore;
  readonly said: string;
};

const NOTE = 'note';

export const withOwnWords = ({
  steps,
  commands,
  state,
  said,
}: Params): ReadonlyArray<PlanInputStep> => {
  const carried = steps.map((step) => {
    const schema = commands.find((command) => command.id === step.commandId)?.args ?? {};
    return Object.entries(schema).find(([, spec]) => spec.ownWords !== undefined);
  });
  const count = carried.filter((entry) => entry !== undefined).length;
  if (count === 0) {
    return steps;
  }
  const sources = recentSaidOf({ state, said });
  return steps.map((step, index) => {
    const entry = carried[index];
    const text = entry === undefined ? undefined : step.args[entry[0]];
    if (entry === undefined || typeof text !== 'string') {
      return step;
    }
    const [name, spec] = entry;
    const own = ownWordsOf({
      text,
      sources,
      ordinal: carried.slice(0, index).filter((other) => other !== undefined).length,
      count,
      isLast: index === steps.length - 1,
    });
    if (own === null || own.words === '') {
      return step;
    }
    const { [NOTE]: given, ...args } = step.args;
    const note = typeof given === 'string' ? given : '';
    if (spec.ownWords === 'goal') {
      return {
        ...step,
        args: { ...args, [name]: own.words },
        ...(areWordsSaid({ text, said }) ? {} : { isReworded: true }),
      };
    }
    const isWhole = !own.isCopied && isAskedToWrite({ text: own.said });
    const isUnclear = !own.isCopied && hasPointer({ text: own.words });
    const added = note !== '' ? note : isWhole || isUnclear ? text : '';
    return {
      ...step,
      args: {
        ...args,
        [name]: withAssistantPart({ words: own.words, part: added, isWhole }),
      },
    };
  });
};
