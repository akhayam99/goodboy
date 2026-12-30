import type { TaskSource } from '../trackerCreateTypes';

type Params = {
  readonly source: Pick<TaskSource, 'kind' | 'workspaceId' | 'permalink'>;
};

const CHANNEL = /\/archives\/([A-Za-z0-9_-]{1,80})/;

export const spotKeyOf = ({ source }: Params): string => {
  const channel = source.kind === 'slack' ? CHANNEL.exec(source.permalink)?.[1] : undefined;
  return [source.workspaceId, source.kind, channel ?? ''].join('|');
};
