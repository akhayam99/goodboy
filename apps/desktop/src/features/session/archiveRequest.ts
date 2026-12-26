import type { SessionId } from '@goodboy/types';

export const ARCHIVE_REQUEST_EVENT = 'goodboy:archive-session';

export type ArchiveRequest = {
  readonly sessionId: SessionId;
  readonly isOffer: boolean;
};

export const requestArchive = ({ sessionId, isOffer }: ArchiveRequest): void => {
  window.dispatchEvent(
    new CustomEvent<ArchiveRequest>(ARCHIVE_REQUEST_EVENT, { detail: { sessionId, isOffer } }),
  );
};
