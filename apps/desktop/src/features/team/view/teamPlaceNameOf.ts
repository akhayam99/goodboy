import type { TeamChannel } from '../rows/teamSnapshot';

type Params = { readonly channel: Pick<TeamChannel, 'kind' | 'name'> };

export const teamPlaceNameOf = ({ channel: { kind, name } }: Params): string => {
  if (kind === 'direct') {
    return 'Direct message';
  }
  return kind === 'group' ? 'Group message' : `#${name}`;
};
