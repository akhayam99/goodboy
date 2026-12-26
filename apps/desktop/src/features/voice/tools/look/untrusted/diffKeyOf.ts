import type { SessionId } from '@goodboy/types';

type Params = {
  readonly sessionId: SessionId;
  readonly file: string | undefined;
};

export const diffKeyOf = ({ sessionId, file }: Params): string =>
  `diff:${sessionId}:${(file?.trim() ?? '').toLowerCase()}`;
