import { countNoun } from '../../../../shared/utils/countNoun';

type Params = {
  readonly count: number;
  readonly firstName: string | null;
};

export const switcherStatusOf = ({ count, firstName }: Params): string => {
  if (count === 0) {
    return 'No other workspaces match';
  }
  const found = `${countNoun({ count, one: 'workspace' })} found.`;
  return firstName === null ? found : `${found} Enter opens ${firstName}.`;
};
