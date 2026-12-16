import { matchFastLane } from '../../../features/commands/fastLane/matchFastLane';
import { settleGroups } from '../../../features/commands/fastLane/settleGroups';
import { isConfirmVerbMiss } from '../../../features/commands/isConfirmVerbMiss';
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
  if (isConfirmVerbMiss({ text, steps: route.steps, commands: ports.commands })) {
    return { kind: 'notUnderstood' };
  }
  return { ...route, isGuessed: true };
};
