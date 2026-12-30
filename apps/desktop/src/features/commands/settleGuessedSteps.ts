import type { VoiceFocusRef } from '@goodboy/types';
import { isConfirmVerbMiss } from './isConfirmVerbMiss';
import type { PlanInputStep } from './plan';
import { currentStepOf } from './currentStepOf';
import { retargetIssueStep } from './retargetIssueStep';
import { retargetSiteSteps } from './site/retargetSiteSteps';
import type { AnswerTo } from './ownWords/askedAbout';
import { withOwnWords } from './ownWords/withOwnWords';
import type { AnyVoiceCommand } from './voiceCommand';
import type { AppStore } from '../../store/store';

type Params = {
  readonly text: string;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly state: AppStore;
  readonly shouldDedupe?: boolean;
  readonly answerTo?: AnswerTo | undefined;
  readonly focus?: ReadonlyArray<VoiceFocusRef>;
  readonly isSpoken?: boolean;
};

type StepParams = {
  readonly step: PlanInputStep;
};

const stepIdentityOf = ({ step }: StepParams): string =>
  `${step.commandId} ${JSON.stringify(step.args)}`;

export const settleGuessedSteps = ({
  text,
  steps,
  commands,
  state,
  shouldDedupe = true,
  answerTo,
  focus = [],
  isSpoken = false,
}: Params): ReadonlyArray<PlanInputStep> | null => {
  const once = retargetSiteSteps({
    text,
    steps: steps.map((step) => currentStepOf({ step })),
    commands,
  })
    .filter(
      (step, index, all) =>
        !shouldDedupe ||
        index === 0 ||
        stepIdentityOf({ step }) !== stepIdentityOf({ step: all[index - 1] ?? step }),
    )
    .map((step) => retargetIssueStep({ step, state, text, focus }));
  return isConfirmVerbMiss({ text, steps: once, commands })
    ? null
    : withOwnWords({ steps: once, commands, said: text, answerTo, isSpoken });
};
