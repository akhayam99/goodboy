import { countNoun } from '../../shared/utils/countNoun';

type Params = {
  readonly count: number;
};

export const fixCommentsAgentName = ({ count }: Params): string =>
  `Fix comments · ${countNoun({ count, one: 'comment' })}`;
