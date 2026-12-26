import type { ConnectionGroups } from './connectionGroups';

type Params = {
  readonly groups: ConnectionGroups;
};

const NO_AGENT = 'Connect an agent to start a session';

export const connectionsSubtitle = ({ groups }: Params): string | null => {
  const { providers } = groups;
  if (providers.total > 0 && providers.readyCount === 0) {
    return NO_AGENT;
  }
  return null;
};
