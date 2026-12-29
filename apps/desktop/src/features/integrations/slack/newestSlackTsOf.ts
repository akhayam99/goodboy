import type { SlackMessage } from './client';

type Params = {
  readonly messages: ReadonlyArray<Pick<SlackMessage, 'ts'>>;
  readonly threadTs: string;
};

export const newestSlackTsOf = ({ messages, threadTs }: Params): string =>
  messages.reduce((newest, { ts }) => (Number(ts) > Number(newest) ? ts : newest), threadTs);
