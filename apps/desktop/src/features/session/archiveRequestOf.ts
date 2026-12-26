import { brandId, type SessionId } from '@goodboy/types';
import type { ArchiveRequest } from './archiveRequest';

type Params = {
  readonly event: Event;
};

export const archiveRequestOf = ({ event }: Params): ArchiveRequest | null => {
  if (!(event instanceof CustomEvent)) {
    return null;
  }
  const detail: unknown = event.detail;
  if (typeof detail !== 'object' || detail === null || !('sessionId' in detail)) {
    return null;
  }
  const { sessionId } = detail;
  if (typeof sessionId !== 'string' || sessionId === '') {
    return null;
  }
  return {
    sessionId: brandId<SessionId>({ value: sessionId }),
    isOffer: 'isOffer' in detail && detail.isOffer === true,
  };
};
