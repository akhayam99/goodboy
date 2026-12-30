import type { TeamFailure } from '../../../store/slices/team/state';
import { teamFailureOf } from './teamFailureOf';
import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channels: ReadonlyArray<Pick<TeamChannel, 'failure'>>;
};

export const keyFailureOf = ({ channels }: Params): TeamFailure | null => {
  const [first = null, ...others] = new Set(
    channels.map(({ failure }) => (failure === null ? null : teamFailureOf({ kind: failure }))),
  );
  return others.length > 0 || first === 'away' ? null : first;
};
