import { countNoun } from '../../shared/utils/countNoun';

type Params = {
  readonly count: number;
};

export const stopAgentsLabelOf = ({ count }: Params): string =>
  `Stop ${countNoun({ count, one: 'agent' })}`;
