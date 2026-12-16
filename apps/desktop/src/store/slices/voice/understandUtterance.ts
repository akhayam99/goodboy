import { matchFastLane } from '../../../features/commands/fastLane/matchFastLane';
import { settleGroups } from '../../../features/commands/fastLane/settleGroups';
import { settleGuessedSteps } from '../../../features/commands/settleGuessedSteps';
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
  coordinate,
}: Params): Promise<UtteranceRoute> => {
  const verdict = matchFastLane({ text, commands: ports.commands });
  if (verdict.kind === 'match') {
    const fast = await settleGroups({ groups: verdict.groups, ports, focus });
    if (fast !== null) {
      return { kind: 'steps', steps: fast };
    }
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
  });
  return settled === null
    ? { kind: 'notUnderstood' }
    : { kind: 'steps', steps: settled, isGuessed: true };
};
