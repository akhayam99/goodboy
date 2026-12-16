import { matchFastLane } from '../../../features/commands/fastLane/matchFastLane';
import { settleGroups } from '../../../features/commands/fastLane/settleGroups';
import type { CoordinateParams } from './types';
import type { UtteranceRoute } from './utteranceRoute';

type Params = CoordinateParams & {
  readonly coordinate: (params: CoordinateParams) => Promise<UtteranceRoute>;
};

export const understandUtterance = async ({
  text,
  language,
  ports,
  context,
  coordinate,
}: Params): Promise<UtteranceRoute> => {
  const verdict = matchFastLane({ text, commands: ports.commands });
  if (verdict.kind === 'match') {
    const fast = await settleGroups({ groups: verdict.groups, ports });
    if (fast !== null) {
      return { kind: 'steps', steps: fast };
    }
  }
  const steps = await ports.understand({ text, language });
  if (steps !== null && steps.length > 0) {
    return { kind: 'steps', steps };
  }
  return coordinate({ text, language, ports, ...(context === undefined ? {} : { context }) });
};
