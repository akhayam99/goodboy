import type {
  PreparePublicationParams,
  PublishParams,
  RetryPublicationParams,
  SliceParams,
} from '../types';
import { preparePublication } from './preparePublication';
import { publishConversations } from './publishConversations';
import { retryPublication } from './retryPublication';

export const createPublicationActions = ({ set, get }: SliceParams) => ({
  preparePublication: ({ ...params }: PreparePublicationParams) =>
    preparePublication({ set, get, ...params }),
  publishConversations: ({ ...params }: PublishParams) =>
    publishConversations({ set, get, ...params }),
  retryPublication: ({ ...params }: RetryPublicationParams) =>
    retryPublication({ set, get, ...params }),
});
