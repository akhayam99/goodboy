import { withAssistantPart } from '../../../shared/utils/assistantPart/withAssistantPart';
import { areWordsSaid } from '../areWordsSaid';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import type { AnswerTo } from './askedAbout';
import { hasPointer } from './hasPointer';
import { isAskedToWrite } from './isAskedToWrite';
import { isReplyOnly } from './isReplyOnly';
import { ownWordsOf } from './ownWordsOf';

type Params = {
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly said: string;
  readonly answerTo?: AnswerTo | undefined;
  readonly isSpoken?: boolean;
};

const NOTE = 'note';

const NO_ANSWER: AnswerTo = { about: null, isPicked: false };

export const withOwnWords = ({
  steps,
  commands,
  said,
  answerTo = NO_ANSWER,
  isSpoken = false,
}: Params): ReadonlyArray<PlanInputStep> => {
  const carried = steps.map((step) => {
    const schema = commands.find((command) => command.id === step.commandId)?.args ?? {};
    return Object.entries(schema).find(([, spec]) => spec.ownWords !== undefined);
  });
  const { about: askedAbout, isPicked } = answerTo;
  const count = carried.filter((entry) => entry !== undefined).length;
  if (count === 0) {
    return steps;
  }
  return steps.map((step, index) => {
    const entry = carried[index];
    const text = entry === undefined ? undefined : step.args[entry[0]];
    if (entry === undefined || typeof text !== 'string') {
      return step;
    }
    const [name, spec] = entry;
    const { [NOTE]: given, ...args } = step.args;
    if (askedAbout?.isMessage === true && count === 1 && isReplyOnly({ text: said })) {
      return { ...step, args: { ...args, [name]: askedAbout.words }, isReworded: true };
    }
    const own = ownWordsOf({
      text,
      said,
      ...(askedAbout === null || askedAbout.isMessage ? {} : { askedAbout: askedAbout.words }),
      isPicked,
      isSpoken,
      ordinal: carried.slice(0, index).filter((other) => other !== undefined).length,
      count,
      isLast: index === steps.length - 1,
      hasStepBefore: index > 0,
    });
    const note = typeof given === 'string' ? given : '';
    if (spec.ownWords === 'goal') {
      const isAsSaid = own !== null && !own.isCut && areWordsSaid({ text, said });
      return {
        ...step,
        args: { ...args, [name]: own?.words ?? text },
        ...(isAsSaid ? {} : { isReworded: true }),
      };
    }
    const isWhole = own === null || (!own.isCopied && isAskedToWrite({ text: own.said }));
    const isUnclear = own !== null && !own.isCopied && hasPointer({ text: own.words });
    const written = note !== '' ? note : isWhole || isUnclear ? text : '';
    const added = own === null ? [text, note].filter((part) => part !== '').join('\n') : written;
    return {
      ...step,
      args: {
        ...args,
        [name]: withAssistantPart({ words: own?.words ?? '', part: added, isWhole }),
      },
      ...(own === null || own.isCut ? { isReworded: true } : {}),
    };
  });
};
