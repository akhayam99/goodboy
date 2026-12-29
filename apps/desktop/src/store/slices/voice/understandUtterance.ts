import { matchFastLane } from '../../../features/commands/fastLane/matchFastLane';
import { settleGroups } from '../../../features/commands/fastLane/settleGroups';
import { retargetIssueStep } from '../../../features/commands/retargetIssueStep';
import { settleGuessedSteps } from '../../../features/commands/settleGuessedSteps';
import { siteStepOf } from '../../../features/commands/site/siteStepOf';
import { sitesNamedIn } from '../../../features/commands/site/sitesNamedIn';
import type { VoiceFocusRef } from '@goodboy/types';
import type { CoordinateParams } from './types';
import type { UtteranceRoute } from './utteranceRoute';

type Params = CoordinateParams & {
  readonly focus?: ReadonlyArray<VoiceFocusRef>;
  readonly coordinate: (params: CoordinateParams) => Promise<UtteranceRoute>;
};

export const understandUtterance = async ({
  text,
  language,
  ports,
  context,
  focus = [],
  answerTo,
  coordinate,
}: Params): Promise<UtteranceRoute> => {
  const verdict = matchFastLane({ text, commands: ports.commands });
  const isSiteSearch =
    sitesNamedIn({ text }).length > 0 &&
    verdict.kind === 'match' &&
    verdict.groups.some((group) => group.some((step) => step.commandId === 'search.run'));
  if (verdict.kind === 'match' && !isSiteSearch) {
    const state = ports.env.getState();
    const groups = verdict.groups.map((group) => {
      const moved = group.map((step) => retargetIssueStep({ step, state, text, focus }));
      return moved.filter(
        (step, index) => moved.findIndex((other) => other.commandId === step.commandId) === index,
      );
    });
    const fast = await settleGroups({ groups, ports, focus });
    if (fast !== null) {
      return { kind: 'steps', steps: fast };
    }
  }
  const site = siteStepOf({ text, commands: ports.commands, isWholePhrase: true });
  if (site !== null) {
    return { kind: 'steps', steps: [site] };
  }
  const steps = await ports.understand({ text, language });
  if (steps !== null && steps.length > 0) {
    return { kind: 'steps', steps };
  }
  const route = await coordinate({
    text,
    language,
    ports,
    ...(context === undefined ? {} : { context }),
  });
  if (route.kind !== 'steps') {
    return route;
  }
  const settled = settleGuessedSteps({
    text,
    steps: route.steps,
    commands: ports.commands,
    state: ports.env.getState(),
    answerTo,
    focus,
  });
  return settled === null
    ? { kind: 'notUnderstood' }
    : { kind: 'steps', steps: settled, isGuessed: true };
};
