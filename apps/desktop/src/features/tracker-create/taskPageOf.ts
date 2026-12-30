import type { TaskHost } from './trackerCreateTypes';

type Params = {
  readonly host: TaskHost;
  readonly placeId: string | null;
};

export const taskPageOf = ({ host, placeId }: Params): string => {
  if (placeId === null) {
    return host.webUrl;
  }
  switch (host.id) {
    case 'linear':
      return host.webUrl;
    case 'jira':
      return `${host.webUrl}/browse/${encodeURIComponent(placeId)}`;
    case 'gitlab':
      return `${host.webUrl}/${placeId}/-/issues`;
    case 'github':
      return `${host.webUrl}/${placeId}/issues`;
    default: {
      const unreachable: never = host.id;
      return unreachable;
    }
  }
};
