import type { TeamThreadMessage } from '../rows/teamRowTypes';

type Params = {
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly readToTs: string | null;
};

export const hasNewerMessages = ({ messages, readToTs }: Params): boolean =>
  readToTs !== null && messages.some(({ ts, author }) => author !== 'me' && ts > readToTs);
